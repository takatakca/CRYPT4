// SMTP-only acknowledgement transport for CRYPT4 (Node / Coolify runtime).
//
// Policy: email delivery is SMTP only — no third-party email API (no Resend or
// equivalent). Automatic sending is DISABLED BY DEFAULT: deliver() performs a
// dry run (it builds and logs the message but sends nothing) unless
// CRYPT4_SMTP_ENABLED is exactly "true" AND a full SMTP configuration is
// present. This keeps the standing rule that no external message leaves the
// system without an explicit, item-by-item decision by the operator/owner.
//
// The transport below is a small, dependency-free SMTP/ESMTP client
// (implicit TLS on 465, or STARTTLS on 587) with AUTH LOGIN/PLAIN. If a
// maintained mailer (e.g. nodemailer) is later added to package.json, only
// sendSmtp() needs to change; buildAcknowledgement() and deliver() stay.
import { connect as tcpConnect } from "node:net";
import { connect as tlsConnect } from "node:tls";

const SUBJECTS = {
  demo: { fr: "CRYPT4 — demande de démonstration reçue", en: "CRYPT4 — demo request received", es: "CRYPT4 — solicitud de demostración recibida" },
  consultation: { fr: "CRYPT4 — demande de consultation reçue", en: "CRYPT4 — consultation request received", es: "CRYPT4 — solicitud de consulta recibida" },
  partner: { fr: "CRYPT4 — demande de partenariat reçue", en: "CRYPT4 — partner request received", es: "CRYPT4 — solicitud de socio recibida" },
  newsletter: { fr: "CRYPT4 — inscription à l'infolettre reçue", en: "CRYPT4 — newsletter signup received", es: "CRYPT4 — suscripción al boletín recibida" },
  privacy: { fr: "CRYPT4 — demande relative à vos renseignements reçue", en: "CRYPT4 — privacy request received", es: "CRYPT4 — solicitud de privacidad recibida" },
};

const BODIES = {
  fr: (ref) => `Bonjour,\n\nNous avons bien reçu votre demande. Référence : ${ref}.\nUn membre de l'équipe CRYPT4 vous répondra. Ce message est un accusé de réception automatique; merci de ne pas y répondre.\n\n— CRYPT4 · MIMT / GROUPE TAKATAK`,
  en: (ref) => `Hello,\n\nWe have received your request. Reference: ${ref}.\nA member of the CRYPT4 team will follow up. This is an automatic acknowledgement; please do not reply.\n\n— CRYPT4 · MIMT / GROUPE TAKATAK`,
  es: (ref) => `Hola,\n\nHemos recibido su solicitud. Referencia: ${ref}.\nUn miembro del equipo CRYPT4 le responderá. Este es un acuse de recibo automático; por favor no responda.\n\n— CRYPT4 · MIMT / GROUPE TAKATAK`,
};

// Build a plain-text acknowledgement. Pure: no I/O. `category` is a key of
// SUBJECTS, `to` the recipient address, `reference` the stored receipt id.
export function buildAcknowledgement(category, to, reference, locale = "fr") {
  const lang = BODIES[locale] ? locale : "fr";
  const subject = (SUBJECTS[category] ?? SUBJECTS.demo)[lang];
  return { to, subject, text: BODIES[lang](reference) };
}

function smtpConfig(env) {
  const host = env.CRYPT4_SMTP_HOST;
  const from = env.CRYPT4_SMTP_FROM;
  const port = Number(env.CRYPT4_SMTP_PORT ?? 587);
  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port, from, user: env.CRYPT4_SMTP_USER, pass: env.CRYPT4_SMTP_PASS };
}

// Decide whether to send. Returns { sent:false, reason } in every gated case so
// callers can store the submission regardless of delivery.
export async function deliver(message, env) {
  if (env.CRYPT4_SMTP_ENABLED !== "true") return { sent: false, reason: "smtp_disabled" };
  const config = smtpConfig(env);
  if (!config) return { sent: false, reason: "smtp_unconfigured" };
  try {
    await sendSmtp(config, message);
    return { sent: true };
  } catch (error) {
    return { sent: false, reason: "smtp_error", detail: error.message };
  }
}

function headerValue(value) {
  // Keep headers single-line; strip CR/LF to prevent header injection.
  return String(value).replace(/[\r\n]+/g, " ").slice(0, 400);
}

async function sendSmtp(config, message) {
  const implicitTls = config.port === 465;
  let socket = await new Promise((resolve, reject) => {
    const factory = implicitTls ? tlsConnect : tcpConnect;
    const options = implicitTls ? { host: config.host, port: config.port, servername: config.host } : { host: config.host, port: config.port };
    const s = factory(options, () => resolve(s));
    s.once("error", reject);
    s.setTimeout(10000, () => { s.destroy(new Error("SMTP timeout")); });
  });

  const read = () => new Promise((resolve, reject) => {
    let data = "";
    const onData = (chunk) => {
      data += chunk.toString("utf8");
      // SMTP multiline replies use "NNN-" on continuation lines and "NNN " on
      // the final line. Resolve once the last complete line starts with code+space.
      const lines = data.split("\r\n").filter(Boolean);
      const last = lines[lines.length - 1];
      if (last && /^\d{3} /.test(last)) {
        socket.off("data", onData);
        socket.off("error", reject);
        resolve({ code: Number(last.slice(0, 3)), text: data });
      }
    };
    socket.on("data", onData);
    socket.once("error", reject);
  });

  const send = (line) => new Promise((resolve, reject) => socket.write(line + "\r\n", (e) => (e ? reject(e) : resolve())));
  const expect = async (ok) => { const r = await read(); if (!ok.includes(r.code)) throw new Error("SMTP " + r.code + ": " + r.text.trim()); return r; };

  await expect([220]);
  await send("EHLO crypt4");
  let ehlo = await expect([250]);
  if (!implicitTls && /STARTTLS/i.test(ehlo.text)) {
    await send("STARTTLS");
    await expect([220]);
    socket = await new Promise((resolve, reject) => {
      const s = tlsConnect({ socket, servername: config.host }, () => resolve(s));
      s.once("error", reject);
    });
    await send("EHLO crypt4");
    ehlo = await expect([250]);
  }
  if (config.user && config.pass) {
    const token = Buffer.from("\0" + config.user + "\0" + config.pass).toString("base64");
    await send("AUTH PLAIN " + token);
    await expect([235]);
  }
  await send("MAIL FROM:<" + headerValue(config.from) + ">");
  await expect([250]);
  await send("RCPT TO:<" + headerValue(message.to) + ">");
  await expect([250, 251]);
  await send("DATA");
  await expect([354]);
  const body = message.text.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..");
  const mime =
    "From: " + headerValue(config.from) + "\r\n" +
    "To: " + headerValue(message.to) + "\r\n" +
    "Subject: " + headerValue(message.subject) + "\r\n" +
    "MIME-Version: 1.0\r\n" +
    "Content-Type: text/plain; charset=utf-8\r\n\r\n" +
    body + "\r\n.";
  await send(mime);
  await expect([250]);
  await send("QUIT");
  socket.end();
}
