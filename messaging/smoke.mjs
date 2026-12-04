import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "matrix-js-sdk";

const origin = new URL(process.env.CRYPT4_MATRIX_LAB_URL ?? "http://127.0.0.1:8988");
if (origin.protocol !== "http:" || origin.hostname !== "127.0.0.1") {
  throw new Error("Run this smoke against the CRYPT4 loopback lab");
}
const accounts = JSON.parse(await readInput());
const noLog = () => {};
const logger = { log: noLog, trace: noLog, debug: noLog, info: noLog, warn: noLog, error: noLog, getChild: () => logger };
const clients = [];

async function readInput() {
  process.stdin.setEncoding("utf8");
  let content = "";
  for await (const part of process.stdin) content += part;
  return content;
}

async function waitFor(check, failure) {
  const until = Date.now() + 18_000;
  do {
    const result = await check();
    if (result) return result;
    await delay(250);
  } while (Date.now() < until);
  throw new Error(failure);
}

async function clientFor(account) {
  const result = await fetch(new URL("/_matrix/client/v3/login", origin), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "m.login.password",
      identifier: { type: "m.id.user", user: account.name },
      password: account.password,
    }),
  });
  assert.equal(result.status, 200);
  const login = await result.json();
  const client = createClient({
    baseUrl: origin.origin, userId: login.user_id, deviceId: login.device_id,
    accessToken: login.access_token, logger,
  });
  clients.push(client);
  await client.initRustCrypto({ useIndexedDB: false });
  await client.startClient({ initialSyncLimit: 10 });
  await waitFor(() => client.isInitialSyncComplete(), "Matrix initial sync did not complete");
  return { client, login };
}

try {
  const alice = await clientFor(accounts[0]);
  const bob = await clientFor(accounts[1]);
  const { room_id: room } = await alice.client.createRoom({
    visibility: "private", preset: "private_chat",
    initial_state: [{ type: "m.room.encryption", state_key: "", content: { algorithm: "m.megolm.v1.aes-sha2" } }],
    invite: [bob.login.user_id],
  });
  await bob.client.joinRoom(room);
  await waitFor(() => {
    const a = alice.client.getRoom(room);
    const b = bob.client.getRoom(room);
    return a?.getJoinedMembers().length === 2 &&
      a?.currentState.getStateEvents("m.room.encryption", "") &&
      b?.currentState.getStateEvents("m.room.encryption", "");
  }, "Encrypted membership did not converge");

  const phrase = "CRYPT4 E2EE " + crypto.randomUUID();
  const { event_id: eventId } = await alice.client.sendTextMessage(room, phrase);
  await waitFor(() => bob.client.getRoom(room)?.getLiveTimeline().getEvents()
    .some((event) => event.getId() === eventId && event.getContent().body === phrase),
  "Recipient could not decrypt the Matrix event");
  const serverResponse = await fetch(new URL(
    "/_matrix/client/v3/rooms/" + encodeURIComponent(room) + "/event/" + encodeURIComponent(eventId), origin,
  ), { headers: { Authorization: "Bearer " + bob.login.access_token } });
  assert.equal(serverResponse.status, 200);
  const raw = await serverResponse.json();
  assert.equal(raw.type, "m.room.encrypted");
  assert.ok(raw.content.ciphertext);
  assert.ok(!JSON.stringify(raw).includes(phrase));

  const rejected = await fetch(new URL(
    "/_matrix/client/v3/rooms/" + encodeURIComponent(room) + "/send/m.room.message/rejected-lab-event", origin,
  ), {
    method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + alice.login.access_token },
    body: JSON.stringify({ msgtype: "m.text", body: "plaintext negative test" }),
  });
  assert.equal(rejected.status, 403);
  await assert.rejects(alice.client.createRoom({ visibility: "public" }), (error) => error.httpStatus === 403);
  console.log("Matrix E2EE verified: recipient decrypted, homeserver returned ciphertext, plaintext and public rooms rejected.");
} finally {
  for (const client of clients) client.stopClient();
}

process.exit(0);
