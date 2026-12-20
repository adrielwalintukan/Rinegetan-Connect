// Server-only: logic behind the admin WhatsApp API routes (status, group, recipients, test, retry).
import { PublicInputError, UserFacingError, GENERIC_ERROR_MESSAGE } from "../api/errors.mjs";
import { staffAccessResponse } from "../courses/import-actions.mjs";
import { WahaError } from "./client.mjs";
import { normalizePhone } from "./messages.mjs";
import { RECIPIENT_FLAG, sendStaffNotification } from "./notify.mjs";

/** A rejection with its own HTTP status; the message is safe to show. */
export class AdminError extends UserFacingError {
  /** @param {string} message @param {number} status */
  constructor(message, status) { super(message); this.status = status; }
}

const BAD_JSON = "Format permintaan tidak valid.";
const FLAGS = ["notify_prayer", "notify_visit", "notify_study_interest"];

/** 415 unless the body is JSON. Call before authenticating. @param {Request} request @returns {Response | null} */
export function requireJson(request) {
  return (request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")
    ? null : Response.json({ error: BAD_JSON }, { status: 415 });
}

/** @param {Request} request @returns {Promise<Record<string, unknown>>} */
export async function readJsonObject(request) {
  let input;
  try { input = await request.json(); } catch { throw new PublicInputError(BAD_JSON); }
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new PublicInputError(BAD_JSON);
  return /** @type {Record<string, unknown>} */ (input);
}

/** Maps any thrown value to a response that never leaks database or WAHA text. @param {unknown} error */
export function adminFailure(error) {
  const denied = staffAccessResponse(error);
  if (denied) return denied;
  if (error instanceof AdminError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof PublicInputError) return Response.json({ error: error.message }, { status: 400 });
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (code === "23505") return Response.json({ error: "Nomor WhatsApp ini sudah terdaftar." }, { status: 409 });
  if (code === "PGRST116") return Response.json({ error: "Data tidak ditemukan." }, { status: 404 });
  if (code === "22P02") return Response.json({ error: "Format data tidak valid." }, { status: 400 });
  return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
}

/** @param {unknown} value @param {string} message @param {number} max */
function text(value, message, max) {
  const s = typeof value === "string" ? value.trim() : "";
  if (!s || s.length > max) throw new PublicInputError(message);
  return s;
}

/** @param {Record<string, unknown>} input @param {string} key */
export function requireId(input, key) {
  if (typeof input[key] !== "string" || !input[key]) throw new PublicInputError(BAD_JSON);
  return input[key];
}

/** Recipient fields from a request body; `partial` (PATCH) accepts any subset plus `active`.
 * @param {Record<string, unknown>} input @param {boolean} partial */
export function parseRecipient(input, partial) {
  /** @type {Record<string, string | boolean>} */
  const out = {};
  if (!partial || "name" in input) out.name = text(input.name, "Nama penerima wajib diisi (maksimal 100 karakter).", 100);
  if (!partial || "phone" in input) out.phone = normalizePhone(/** @type {string} */ (input.phone));
  for (const flag of partial ? [...FLAGS, "active"] : FLAGS) {
    if (flag in input) {
      if (typeof input[flag] !== "boolean") throw new PublicInputError("Pengaturan notifikasi tidak valid.");
      out[flag] = input[flag];
    } else if (!partial) out[flag] = false;
  }
  return out;
}

/** @param {Record<string, unknown>} input */
export function parseGroup(input) {
  const id = typeof input.group_chat_id === "string" ? input.group_chat_id.trim() : "";
  if (!/^[^\s@]+@g\.us$/.test(id)) throw new PublicInputError("ID grup WhatsApp tidak valid.");
  return { group_chat_id: id, group_name: text(input.group_name, "Nama grup wajib diisi (maksimal 100 karakter).", 100) };
}

/** @param {{ sessionStatus: () => Promise<{ status: string, me: string | null }> } | null} waha
 * @param {{ group_chat_id?: string | null, group_bot_id?: string | null } | null} [settings] */
export async function whatsappStatus(waha, settings = null) {
  if (!waha) return { configured: false, status: "NOT_CONFIGURED", me: null, group_needs_reselect: false };
  try {
    const { status, me } = await waha.sessionStatus();
    const bot = settings?.group_bot_id;
    return { configured: true, status, me: me ?? null, group_needs_reselect: Boolean(settings?.group_chat_id && bot && me && me !== bot) };
  } catch { return { configured: true, status: "UNREACHABLE", me: null, group_needs_reselect: false }; }
}

/** The bot number WAHA is logged in as, or null when unknown/unreachable. @param {any} waha */
export async function currentBotId(waha) {
  try { return (await waha?.sessionStatus())?.me ?? null; } catch { return null; }
}

/** @param {unknown} error */
function wahaDown(error) {
  return error instanceof WahaError && error.status === null
    ? new AdminError("WhatsApp tidak dapat dihubungi. Pengaturan grup tidak berubah.", 503)
    : new AdminError("Tidak dapat menghubungi WhatsApp.", 502);
}

/** Logs the bot out and restarts the session so a new QR appears. Returns the old bot number, or null when unknown. @param {any} waha */
export async function gantiBot(waha) {
  requireWaha(waha);
  const before = await currentBotId(waha);
  // An HTTP refusal on logout (e.g. session already stopped) is fine: start decides.
  try { await waha.logout(); } catch (error) { if (!(error instanceof WahaError) || error.status === null) throw wahaDown(error); }
  try { await waha.start(); } catch (error) { throw wahaDown(error); }
  // A refused logout can leave the old number connected; never report that as a successful switch.
  let after;
  try { after = await waha.sessionStatus(); } catch (error) { throw wahaDown(error); }
  if (after.status === "WORKING") throw new AdminError("Nomor lama belum terputus. Coba lagi.", 409);
  return before;
}

/** @param {any} waha */
export async function fetchQr(waha) {
  requireWaha(waha);
  const notReady = new AdminError("QR belum tersedia.", 409);
  let me;
  try { me = await waha.sessionStatus(); } catch (error) { throw wahaDown(error); }
  if (me.status !== "SCAN_QR_CODE") throw notReady;
  try { return await waha.qrImage(); }
  catch (error) { throw error instanceof WahaError && error.status === null && error.message !== "Respons WAHA tidak valid" ? wahaDown(error) : notReady; }
}

/** @template T @param {{ data: T | null, error: unknown }} result @returns {T} */
export function unwrap({ data, error }) { if (error) throw error; return /** @type {T} */ (data); }

/** @param {any} waha */
export function requireWaha(waha) {
  if (!waha) throw new AdminError("WhatsApp belum dikonfigurasi.", 503);
  return waha;
}

/** @param {any} waha @param {() => Promise<any>} fn */
export async function viaWaha(waha, fn) {
  try { return await fn(); } catch { throw new AdminError("Tidak dapat menghubungi WhatsApp.", 502); }
}

/** Sends the fixed test message to one recipient and logs it. @param {any} client @param {any} waha @param {string} recipientId @param {string} userId */
export async function sendTestMessage(client, waha, recipientId, userId) {
  requireWaha(waha);
  const recipient = unwrap(await client.from("whatsapp_recipients").select("id, phone").eq("id", recipientId).single());
  let error = null;
  try { await waha.sendText(recipient.phone, "Pesan uji dari gmahkrinegetan.web.id."); }
  catch (e) { error = String((e instanceof Error && e.message) || "Pengiriman gagal").slice(0, 200); }
  unwrap(await client.from("whatsapp_messages").insert({
    kind: "test", recipient_id: recipient.id, chat_id: recipient.phone,
    status: error === null ? "sent" : "failed", error, sent_by: userId,
  }).select("id"));
  if (error !== null) throw new AdminError("Pesan uji gagal dikirim.", 502);
}

/** Re-sends a failed staff notification from its (re-read) source row. @param {any} client @param {any} waha @param {string} messageId @param {string} [userId] */
export async function retryMessage(client, waha, messageId, userId) {
  requireWaha(waha);
  const log = unwrap(await client.from("whatsapp_messages")
    .select("id, kind, status, source_table, source_id, recipient_id, contact_id, chat_id, created_at").eq("id", messageId).single());
  if (log.kind === "petugas" && log.status === "failed") {
    // Dynamic: group-post imports this module, and pulls in sharp.
    return (await import("./group-post.mjs")).retryPetugas(client, waha, log, userId);
  }
  if (log.kind !== "staff_notification" || log.status !== "failed" || !Object.hasOwn(RECIPIENT_FLAG, log.source_table)) {
    throw new AdminError("Pesan ini tidak dapat dikirim ulang.", 400);
  }
  const source = unwrap(await client.from(log.source_table).select("*").eq("id", log.source_id).maybeSingle());
  if (!source) throw new AdminError("Data asli sudah dihapus.", 410);
  const recipient = log.recipient_id
    ? unwrap(await client.from("whatsapp_recipients").select("id, phone, active, notify_prayer, notify_visit, notify_study_interest").eq("id", log.recipient_id).maybeSingle()) : null;
  if (!recipient) throw new AdminError("Penerima sudah dihapus.", 410);
  if (!recipient.active) throw new AdminError("Penerima sudah dinonaktifkan.", 409);
  if (!recipient[RECIPIENT_FLAG[/** @type {keyof typeof RECIPIENT_FLAG} */ (log.source_table)]]) {
    throw new AdminError("Penerima tidak lagi menerima notifikasi jenis ini.", 409);
  }
  const already = unwrap(await client.from("whatsapp_messages").select("id").eq("kind", "staff_notification")
    .eq("source_table", log.source_table).eq("source_id", log.source_id).eq("recipient_id", recipient.id).eq("status", "sent").limit(1));
  if (already.length) throw new AdminError("Pesan ini sudah terkirim.", 409);
  if (!(await sendStaffNotification(client, waha, log.source_table, source, recipient, userId))) {
    throw new AdminError("Pengiriman ulang gagal.", 502);
  }
}


/** @param {any} client @param {any} waha @param {keyof typeof RECIPIENT_FLAG} table @param {string} id @param {string} userId */
export async function sendPastoral(client, waha, table, id, userId) {
  const source = unwrap(await client.from(table).select("*").eq("id", id).maybeSingle());
  if (!source) throw new AdminError("Data asli sudah dihapus.", 410);
  const recipients = unwrap(await client.from("whatsapp_recipients").select("id, phone")
    .eq("active", true).eq(RECIPIENT_FLAG[table], true));
  if (!recipients.length) throw new AdminError("Belum ada penerima aktif untuk kategori ini. Periksa pengaturan WhatsApp.", 409);
  const logs = unwrap(await client.from("whatsapp_messages").select("chat_id").eq("kind", "staff_notification")
    .eq("source_table", table).eq("source_id", id).eq("status", "sent"));
  const delivered = new Set(logs.map((/** @type {{chat_id: string}} */ log) => log.chat_id));
  const result = { sent: 0, failed: 0, skipped: 0 };
  for (const recipient of recipients) {
    if (delivered.has(recipient.phone)) result.skipped++;
    else if (await sendStaffNotification(client, waha, table, source, recipient, userId)) result.sent++;
    else result.failed++;
  }
  return result;
}
