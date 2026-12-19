// PostgreSQL persistence for the Node runtime (Coolify).
//
// This is a small, dependency-free client for the PostgreSQL v3 wire protocol:
// password / MD5 / SCRAM-SHA-256 authentication, optional TLS, the extended
// query protocol with text parameters, and a bounded connection pool. It
// exposes the same prepare(...).bind(...).run/first/all surface as the D1
// binding and scripts/sqlite.mjs so worker code stays database-neutral.
//
// It deliberately covers only what CRYPT4 uses. If a maintained driver such
// as node-postgres ("pg") is later added to package.json, only this file has
// to change: keep openPostgres() and its return shape.
import { connect as tcpConnect } from "node:net";
import { connect as tlsConnect } from "node:tls";
import { createHash, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";

const MIGRATIONS = ["0000_intake.sql", "0001_workspace.sql", "0002_commerce.sql", "0003_intake_rate_limit.sql", "0004_org_admin.sql", "0005_org_alerts.sql"];
const MIGRATION_LOCK = 4_052_011_904; // arbitrary constant for pg_advisory_xact_lock
const INTEGER_TYPES = new Set([20, 21, 23]); // int8, int2, int4

export class PostgresError extends Error {
  constructor(fields) {
    super(fields.M ?? "PostgreSQL error");
    this.name = "PostgresError";
    this.code = fields.C;
    this.severity = fields.V ?? fields.S;
    this.detail = fields.D;
    this.constraint = fields.n;
  }
}

export function parseDatabaseUrl(value) {
  const url = new URL(value);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error("DATABASE_URL must use postgres://");
  const sslmode = url.searchParams.get("sslmode") ?? "disable";
  if (!["disable", "require", "verify-full"].includes(sslmode)) {
    throw new Error("Unsupported sslmode; use disable, require or verify-full");
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  return {
    host: url.hostname.replace(/^\[|\]$/g, "") || "127.0.0.1",
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: database || decodeURIComponent(url.username),
    sslmode,
    sslrootcert: url.searchParams.get("sslrootcert"),
    max: Math.max(1, Math.min(20, Number(url.searchParams.get("pool_max") ?? 5) || 5)),
  };
}

// Convert "?" placeholders (D1/SQLite style) into $1..$n, ignoring quoted text.
export function toPositional(sql) {
  let out = "";
  let n = 0;
  let quote = null;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (quote) {
      out += ch;
      if (ch === quote) {
        if (sql[i + 1] === quote) out += sql[++i];
        else quote = null;
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      out += ch;
    } else if (ch === "?") {
      out += "$" + ++n;
    } else {
      out += ch;
    }
  }
  return out;
}

function encodeParam(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return Buffer.from(value ? "t" : "f");
  if (typeof value === "number" || typeof value === "bigint") {
    if (typeof value === "number" && !Number.isFinite(value)) throw new TypeError("Non-finite numeric parameter");
    return Buffer.from(String(value));
  }
  if (typeof value === "string") return Buffer.from(value, "utf8");
  throw new TypeError("Unsupported parameter type: " + typeof value);
}

function decodeValue(buffer, typeId) {
  const text = buffer.toString("utf8");
  if (INTEGER_TYPES.has(typeId)) {
    const number = Number(text);
    if (!Number.isSafeInteger(number)) throw new RangeError("Integer column exceeds the safe JavaScript range");
    return number;
  }
  if (typeId === 16) return text === "t";
  return text;
}

class Writer {
  constructor() { this.parts = []; }
  int16(n) { const b = Buffer.alloc(2); b.writeInt16BE(n); this.parts.push(b); return this; }
  int32(n) { const b = Buffer.alloc(4); b.writeInt32BE(n); this.parts.push(b); return this; }
  cstr(s) { this.parts.push(Buffer.from(s, "utf8"), Buffer.from([0])); return this; }
  bytes(b) { this.parts.push(b); return this; }
  message(type) {
    const body = Buffer.concat(this.parts);
    const header = Buffer.alloc(type ? 5 : 4);
    if (type) { header.write(type, 0, "latin1"); header.writeInt32BE(body.length + 4, 1); }
    else header.writeInt32BE(body.length + 4, 0);
    return Buffer.concat([header, body]);
  }
}

class Reader {
  constructor(buffer) { this.buffer = buffer; this.offset = 0; }
  int16() { const v = this.buffer.readInt16BE(this.offset); this.offset += 2; return v; }
  int32() { const v = this.buffer.readInt32BE(this.offset); this.offset += 4; return v; }
  cstr() {
    const end = this.buffer.indexOf(0, this.offset);
    const value = this.buffer.toString("utf8", this.offset, end);
    this.offset = end + 1;
    return value;
  }
  bytes(n) { const v = this.buffer.subarray(this.offset, this.offset + n); this.offset += n; return v; }
  rest() { return this.buffer.subarray(this.offset); }
}

function errorFields(payload) {
  const reader = new Reader(payload);
  const fields = {};
  while (reader.offset < payload.length) {
    const code = String.fromCharCode(payload[reader.offset++]);
    if (code === "\0") break;
    fields[code] = reader.cstr();
  }
  return fields;
}

function parseScram(message) {
  return Object.fromEntries(message.split(",").map((part) => [part[0], part.slice(2)]));
}

class Connection {
  constructor(config) {
    this.config = config;
    this.buffer = Buffer.alloc(0);
    this.waiting = null; // { onMessage(type, payload) }
    this.dead = false;
  }

  async open() {
    const { host, port, sslmode } = this.config;
    let socket = await new Promise((resolve, reject) => {
      const s = tcpConnect({ host, port });
      s.once("connect", () => resolve(s));
      s.once("error", reject);
    });
    if (sslmode !== "disable") {
      socket.write(new Writer().int32(80877103).message());
      const answer = await new Promise((resolve, reject) => {
        socket.once("data", (d) => resolve(String.fromCharCode(d[0])));
        socket.once("error", reject);
      });
      if (answer !== "S") { socket.destroy(); throw new Error("PostgreSQL server refused TLS"); }
      socket = await new Promise((resolve, reject) => {
        const options = { socket, servername: host, rejectUnauthorized: sslmode === "verify-full" };
        if (this.config.sslrootcert) options.ca = readFileSync(this.config.sslrootcert);
        const s = tlsConnect(options, () => resolve(s));
        s.once("error", reject);
      });
    }
    this.socket = socket;
    socket.setNoDelay(true);
    socket.on("data", (chunk) => this.receive(chunk));
    socket.on("error", (error) => this.fail(error));
    socket.on("close", () => this.fail(new Error("PostgreSQL connection closed")));
    await this.startup();
    return this;
  }

  receive(chunk) {
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
    while (this.buffer.length >= 5) {
      const length = this.buffer.readInt32BE(1);
      if (this.buffer.length < length + 1) break;
      const type = String.fromCharCode(this.buffer[0]);
      const payload = this.buffer.subarray(5, length + 1);
      this.buffer = this.buffer.subarray(length + 1);
      if (type === "N" || type === "S" || type === "A") continue; // notices, parameter status, notifications
      if (this.waiting) this.waiting.onMessage(type, payload);
    }
  }

  fail(error) {
    if (this.dead) return;
    this.dead = true;
    this.socket?.destroy();
    const waiting = this.waiting;
    this.waiting = null;
    waiting?.onError(error);
  }

  exchange(messages, handler) {
    if (this.dead) return Promise.reject(new Error("PostgreSQL connection is closed"));
    return new Promise((resolve, reject) => {
      this.waiting = {
        onMessage: (type, payload) => {
          try {
            const done = handler(type, payload);
            if (done) { this.waiting = null; done.error ? reject(done.error) : resolve(done.value); }
          } catch (error) {
            this.waiting = null;
            this.fail(error);
            reject(error);
          }
        },
        onError: reject,
      };
      if (messages.length) this.socket.write(Buffer.concat(messages));
    });
  }

  async startup() {
    const { user, database, password } = this.config;
    const startup = new Writer().int32(196608)
      .cstr("user").cstr(user).cstr("database").cstr(database)
      .cstr("application_name").cstr("crypt4").cstr("client_encoding").cstr("UTF8")
      .bytes(Buffer.from([0])).message();
    let scram = null;
    let error = null;
    await this.exchange([startup], (type, payload) => {
      if (type === "E") { error = new PostgresError(errorFields(payload)); return { error }; }
      if (type === "Z") return { value: true };
      if (type !== "R") return null;
      const reader = new Reader(payload);
      const code = reader.int32();
      if (code === 0) return null;
      if (code === 3) { this.socket.write(new Writer().cstr(password).message("p")); return null; }
      if (code === 5) {
        const salt = reader.bytes(4);
        const inner = createHash("md5").update(password + user).digest("hex");
        const outer = createHash("md5").update(Buffer.concat([Buffer.from(inner), salt])).digest("hex");
        this.socket.write(new Writer().cstr("md5" + outer).message("p"));
        return null;
      }
      if (code === 10) {
        const mechanisms = [];
        while (reader.offset < payload.length - 1) mechanisms.push(reader.cstr());
        if (!mechanisms.includes("SCRAM-SHA-256")) throw new Error("PostgreSQL requires an unsupported SASL mechanism");
        const nonce = randomBytes(18).toString("base64");
        const first = "n=,r=" + nonce;
        scram = { nonce, first };
        const data = Buffer.from("n,," + first);
        this.socket.write(new Writer().cstr("SCRAM-SHA-256").int32(data.length).bytes(data).message("p"));
        return null;
      }
      if (code === 11) {
        const serverFirst = reader.rest().toString("utf8");
        const attrs = parseScram(serverFirst);
        if (!attrs.r?.startsWith(scram.nonce) || !attrs.s || !attrs.i) throw new Error("Invalid SCRAM server message");
        const salted = pbkdf2Sync(password.normalize("NFKC"), Buffer.from(attrs.s, "base64"), Number(attrs.i), 32, "sha256");
        const clientKey = createHmac("sha256", salted).update("Client Key").digest();
        const storedKey = createHash("sha256").update(clientKey).digest();
        const withoutProof = "c=biws,r=" + attrs.r;
        const authMessage = scram.first + "," + serverFirst + "," + withoutProof;
        const signature = createHmac("sha256", storedKey).update(authMessage).digest();
        const proof = Buffer.from(clientKey.map((byte, i) => byte ^ signature[i]));
        const serverKey = createHmac("sha256", salted).update("Server Key").digest();
        scram.serverSignature = createHmac("sha256", serverKey).update(authMessage).digest();
        this.socket.write(new Writer().bytes(Buffer.from(withoutProof + ",p=" + proof.toString("base64"))).message("p"));
        return null;
      }
      if (code === 12) {
        const verifier = Buffer.from(parseScram(reader.rest().toString("utf8")).v ?? "", "base64");
        if (verifier.length !== 32 || !timingSafeEqual(verifier, scram.serverSignature)) {
          throw new Error("PostgreSQL server signature mismatch");
        }
        return null;
      }
      throw new Error("Unsupported PostgreSQL authentication method " + code);
    });
    if (error) throw error;
  }

  // Extended protocol: one statement, text parameters, text results.
  query(sql, params = []) {
    const parse = new Writer().cstr("").cstr(sql).int16(0).message("P");
    const bind = new Writer().cstr("").cstr("").int16(0).int16(params.length);
    for (const value of params) {
      const encoded = encodeParam(value);
      if (encoded === null) bind.int32(-1);
      else bind.int32(encoded.length).bytes(encoded);
    }
    bind.int16(0);
    const messages = [
      parse, bind.message("B"),
      new Writer().bytes(Buffer.from("P\0", "latin1")).message("D"),
      new Writer().cstr("").int32(0).message("E"),
      new Writer().message("S"),
    ];
    let columns = [];
    const rows = [];
    let changes = 0;
    let error = null;
    return this.exchange(messages, (type, payload) => {
      if (type === "T") {
        const reader = new Reader(payload);
        const count = reader.int16();
        columns = [];
        for (let i = 0; i < count; i++) {
          const name = reader.cstr();
          reader.int32(); reader.int16();
          const typeId = reader.int32();
          reader.int16(); reader.int32(); reader.int16();
          columns.push({ name, typeId });
        }
      } else if (type === "D") {
        const reader = new Reader(payload);
        const count = reader.int16();
        const row = {};
        for (let i = 0; i < count; i++) {
          const length = reader.int32();
          row[columns[i].name] = length === -1 ? null : decodeValue(reader.bytes(length), columns[i].typeId);
        }
        rows.push(row);
      } else if (type === "C") {
        const tag = new Reader(payload).cstr().split(" ");
        changes = Number(tag.at(-1)) || 0;
      } else if (type === "E") {
        error = new PostgresError(errorFields(payload));
      } else if (type === "Z") {
        return error ? { error } : { value: { rows, changes } };
      }
      return null;
    });
  }

  // Simple protocol: may contain several statements (migrations, transactions).
  simple(sql) {
    let error = null;
    return this.exchange([new Writer().cstr(sql).message("Q")], (type, payload) => {
      if (type === "E") error = new PostgresError(errorFields(payload));
      if (type === "Z") return error ? { error } : { value: true };
      return null;
    });
  }

  close() {
    if (this.dead) return;
    this.dead = true;
    try { this.socket.end(new Writer().message("X")); } catch { this.socket.destroy(); }
  }
}

class Pool {
  constructor(config) {
    this.config = config;
    this.idle = [];
    this.size = 0;
    this.queue = [];
    this.closed = false;
  }

  async acquire() {
    if (this.closed) throw new Error("PostgreSQL pool is closed");
    while (this.idle.length) {
      const connection = this.idle.pop();
      if (!connection.dead) return connection;
      this.size--;
    }
    if (this.size < this.config.max) {
      this.size++;
      try {
        return await new Connection(this.config).open();
      } catch (error) {
        this.size--;
        this.wake();
        throw error;
      }
    }
    return new Promise((resolve, reject) => this.queue.push({ resolve, reject }));
  }

  release(connection) {
    if (connection.dead || this.closed) {
      this.size--;
      connection.close();
      this.wake();
      return;
    }
    const waiter = this.queue.shift();
    if (waiter) waiter.resolve(connection);
    else this.idle.push(connection);
  }

  wake() {
    const waiter = this.queue.shift();
    if (waiter) this.acquire().then(waiter.resolve, waiter.reject);
  }

  async with(task) {
    const connection = await this.acquire();
    try {
      return await task(connection);
    } finally {
      this.release(connection);
    }
  }

  async close() {
    this.closed = true;
    for (const waiter of this.queue.splice(0)) waiter.reject(new Error("PostgreSQL pool is closed"));
    for (const connection of this.idle.splice(0)) connection.close();
  }
}

async function migrate(pool) {
  await pool.with(async (connection) => {
    await connection.simple("BEGIN");
    try {
      await connection.query("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
      await connection.simple(
        "CREATE TABLE IF NOT EXISTS crypt4_schema_migrations (" +
        "version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"
      );
      const { rows } = await connection.query("SELECT COALESCE(MAX(version), 0) AS version FROM crypt4_schema_migrations");
      const version = rows[0].version;
      if (version > MIGRATIONS.length) throw new Error("Database schema is newer than the application");
      for (let i = version; i < MIGRATIONS.length; i++) {
        await connection.simple(readFileSync(new URL("../drizzle/postgres/" + MIGRATIONS[i], import.meta.url), "utf8"));
        await connection.query("INSERT INTO crypt4_schema_migrations (version, name) VALUES ($1, $2)", [i + 1, MIGRATIONS[i]]);
      }
      await connection.simple("COMMIT");
    } catch (error) {
      await connection.simple("ROLLBACK").catch(() => {});
      throw error;
    }
  });
}

export async function openPostgres(databaseUrl, { migrate: runMigrations = true } = {}) {
  const pool = new Pool(parseDatabaseUrl(databaseUrl));
  try {
    if (runMigrations) await migrate(pool);
    else await pool.with((c) => c.query("SELECT 1"));
  } catch (error) {
    await pool.close();
    throw error;
  }
  const execute = (sql, params) => pool.with((connection) => connection.query(sql, params));
  return {
    prepare(sql) {
      const text = toPositional(sql);
      const bound = (params) => ({
        run: async () => {
          const { changes } = await execute(text, params);
          return { changes, meta: { changes } };
        },
        first: async () => (await execute(text, params)).rows[0] ?? null,
        all: async () => ({ results: (await execute(text, params)).rows }),
      });
      return { bind: (...params) => bound(params), ...bound([]) };
    },
    close: () => pool.close(),
  };
}
