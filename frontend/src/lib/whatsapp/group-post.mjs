// Server-only: posts a worship roster or published announcement (optional flyer) to the congregation WhatsApp group.
import sharp from "sharp";
import { AdminError, requireWaha, unwrap } from "./admin.mjs";
import { WahaError } from "./client.mjs";
import { announcementGroupText, eventGroupText, petugasText, reminderText, worshipGroupText } from "./messages.mjs";
import { groupByPhone } from "./petugas.mjs";
import { addDays, witaToday } from "../staff/dashboard-stats.mjs";

const TABLES = {
  announcements: { columns: "id, title, summary, body, status, cover_asset_id", text: announcementGroupText },
  worship_services: { columns: "*", text: worshipGroupText },
  events: { columns: "id, title, slug, summary, starts_at, ends_at, all_day, venue, status, cover_asset_id, auto_reminder", text: eventGroupText },
};
const PETUGAS = { worship_services: { column: "worship_service_id", kind: "ibadah" }, events: { column: "event_id", kind: "kegiatan" } };
const MAX_CONTACT_IDS = 40;
/** "62812…@c.us" -> "***" + last 4 digits of the number. @param {string} phone */
const maskPhone = (phone) => `***${phone.split("@")[0].slice(-4)}`;

/** Contacts of this source grouped per phone number; announcements have none. @param {any} admin @param {keyof typeof TABLES} table @param {string} id */
async function loadPetugas(admin, table, id) {
  const cfg = Object.hasOwn(PETUGAS, table) ? PETUGAS[/** @type {keyof typeof PETUGAS} */ (table)] : null;
  if (!cfg) return [];
  return groupByPhone(unwrap(await admin.from("kontak_petugas").select("id, name, role, phone").eq(cfg.column, id).order("position")));
}
const DUPLICATE_WINDOW_MS = 60_000;

/** Downloads the flyer and converts it to a 1600px JPEG, or null when it may not be sent (not public, no consent, hidden, missing).
 * @param {any} admin @param {string | null | undefined} assetId */
export async function loadFlyerJpeg(admin, assetId) {
  if (!assetId) return null;
  const asset = unwrap(await admin.from("media_assets").select("storage_path, status, consent_status, hidden_at").eq("id", assetId).maybeSingle());
  if (!asset || asset.status !== "published" || asset.consent_status !== "approved" || asset.hidden_at) return null;
  const { data, error } = await admin.storage.from("media").download(asset.storage_path);
  if (error || !data) return null;
  const jpeg = await sharp(Buffer.from(await data.arrayBuffer())).resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  return { mimetype: "image/jpeg", filename: "flyer.jpg", data: jpeg.toString("base64") };
}

/** @param {unknown} table @param {unknown} id */
export function parseSource(table, id) {
  if (typeof table !== "string" || !Object.hasOwn(TABLES, table) || typeof id !== "string" || !id) throw new AdminError("Format permintaan tidak valid.", 400);
  return /** @type {keyof typeof TABLES} */ (table);
}

/** @param {any} admin @param {keyof typeof TABLES} table @param {string} id */
async function loadSource(admin, table, id) {
  const row = unwrap(await admin.from(table).select(TABLES[table].columns).eq("id", id).maybeSingle());
  if (!row) throw new AdminError("Data tidak ditemukan.", 404);
  if (row.status !== "published") throw new AdminError("Hanya konten yang sudah terbit yang dapat dikirim ke grup.", 409);
  return row;
}

/** Dialog content: the text that will be sent, whether a flyer goes along, and the last successful send.
 * @param {any} admin @param {keyof typeof TABLES} table @param {string} id */
export async function groupPostPreview(admin, table, id) {
  const row = await loadSource(admin, table, id);
  const [last] = unwrap(await admin.from("whatsapp_messages").select("created_at, sent_by").eq("kind", "group_post").eq("source_table", table)
    .eq("source_id", id).eq("status", "sent").order("created_at", { ascending: false }).limit(1));
  const profile = last?.sent_by ? unwrap(await admin.from("profiles").select("display_name").eq("id", last.sent_by).maybeSingle()) : null;
  // Events use their WITA start date, worship services their service_date; H-1 only counts while that morning is still ahead.
  const eventDate = table === "events" ? witaToday(new Date(row.starts_at)) : row.service_date;
  const h1 = table !== "announcements" && row.auto_reminder === true ? addDays(eventDate, -1) : null;
  const autoReminder = h1 && h1 > witaToday() ? { date: h1 } : null;
  return {
    preview: TABLES[table].text(row),
    reminderPreview: reminderText(TABLES[table].text(row)),
    petugas: (await loadPetugas(admin, table, id)).map(({ phone, ...rest }) => ({ phone_masked: maskPhone(phone), ...rest })),
    hasImage: table !== "worship_services" && Boolean(row.cover_asset_id) && Boolean(await loadFlyerJpeg(admin, row.cover_asset_id).catch(() => null)),
    last: last ? { created_at: last.created_at, sent_by_name: last.sent_by ? profile?.display_name ?? null : "Sistem" } : null,
    // Announcements have no reminder, so the key is left out for them.
    ...(table !== "announcements" && { autoReminder }),
  };
}

/** @param {any} admin @param {any} waha @param {keyof typeof TABLES} table @param {string} id @param {string | null} userId @param {string[] | "all"} [contactIds] @param {"biasa" | "pengingat"} [mode] */
export async function sendGroupPost(admin, waha, table, id, userId, contactIds = [], mode = "biasa") {
  requireWaha(waha);
  const row = await loadSource(admin, table, id);
  const { group_chat_id: chatId } = unwrap(await admin.from("whatsapp_settings").select("group_chat_id").eq("id", 1).single());
  if (!chatId) throw new AdminError("Grup WhatsApp belum dipilih.", 409);
  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
  const recent = unwrap(await admin.from("whatsapp_messages").select("id").eq("kind", "group_post").eq("source_table", table)
    .eq("source_id", id).eq("status", "sent").gte("created_at", since).limit(1));
  if (recent.length) throw new AdminError("Sudah dikirim barusan. Tunggu sebentar sebelum mengirim lagi.", 409);

  const base = TABLES[table].text(row);
  const text = mode === "pengingat" ? reminderText(base) : base;
  const flyer = table !== "worship_services" ? await loadFlyerJpeg(admin, row.cover_asset_id).catch(() => null) : null;
  let error = null;
  try { if (flyer) await waha.sendImage(chatId, flyer, text); else await waha.sendText(chatId, text); }
  catch (e) { error = String((e instanceof Error && e.message) || "Pengiriman gagal").slice(0, 200); }
  unwrap(await admin.from("whatsapp_messages").insert({
    kind: "group_post", source_table: table, source_id: id, chat_id: chatId,
    status: error === null ? "sent" : "failed", error, sent_by: userId,
  }).select("id"));
  if (error !== null) throw new AdminError("Gagal mengirim ke WhatsApp. Coba lagi nanti.", 502);
  return { petugas: await sendPetugas(admin, waha, table, id, userId, base, contactIds, mode === "pengingat") };
}

/** Private messages after a successful group post; logs each outcome, never throws. */
async function sendPetugas(/** @type {any} */ admin, /** @type {any} */ waha, /** @type {keyof typeof TABLES} */ table, /** @type {string} */ id,
  /** @type {string | null} */ userId, /** @type {string} */ groupText, /** @type {string[] | "all"} */ contactIds, /** @type {boolean} */ reminder) {
  const result = { sent: 0, failed: 0 };
  const picked = new Set(contactIds === "all" ? [] : contactIds);
  const targets = contactIds === "all" ? await loadPetugas(admin, table, id)
    : picked.size ? (await loadPetugas(admin, table, id)).filter((g) => g.contactIds.some((c) => picked.has(c))) : [];
  const kind = Object.hasOwn(PETUGAS, table) ? PETUGAS[/** @type {keyof typeof PETUGAS} */ (table)].kind : "kegiatan";
  let unreachable = false;
  for (const g of targets) {
    let err = null;
    if (unreachable) err = "WAHA tidak terjangkau";
    else {
      try { await waha.sendText(g.phone, petugasText({ name: g.name, roles: g.roles, kind: /** @type {"ibadah" | "kegiatan"} */ (kind), groupText, reminder })); }
      catch (e) {
        if (e instanceof WahaError && e.status === null) unreachable = true;
        err = "Pengiriman gagal"; // fixed text: a WAHA message could carry the number in any format
      }
    }
    if (err === null) result.sent++; else result.failed++;
    try {
      await admin.from("whatsapp_messages").insert({
        kind: "petugas", source_table: table, source_id: id, contact_id: g.contactIds[0], chat_id: g.phone,
        status: err === null ? "sent" : "failed", error: err, sent_by: userId,
      });
    } catch { /* log is best effort */ }
  }
  return result;
}

/** Re-sends one failed petugas message from current data (contact, all roles of that phone, source text). @param {any} admin @param {any} waha @param {any} log @param {string | undefined} userId */
export async function retryPetugas(admin, waha, log, userId) {
  if (!Object.hasOwn(PETUGAS, log.source_table)) throw new AdminError("Pesan ini tidak dapat dikirim ulang.", 400);
  const table = /** @type {"worship_services" | "events"} */ (log.source_table);
  const gone = new AdminError("Kontak petugas sudah dihapus.", 410);
  // A masked chat_id (purged after the event) is never sent to; same as a deleted contact.
  if (!log.contact_id || !/^62\d+@c\.us$/.test(log.chat_id ?? "")) throw gone;
  const contact = unwrap(await admin.from("kontak_petugas").select("id, phone").eq("id", log.contact_id).maybeSingle());
  if (!contact) throw gone;
  const row = unwrap(await admin.from(table).select(TABLES[table].columns).eq("id", log.source_id).maybeSingle());
  if (!row) throw new AdminError("Data asli sudah dihapus.", 410);
  if (row.status !== "published") throw new AdminError("Data asli tidak lagi diterbitkan.", 409);
  const group = (await loadPetugas(admin, table, log.source_id)).find((g) => g.phone === contact.phone);
  if (!group) throw gone;
  const already = unwrap(await admin.from("whatsapp_messages").select("id").eq("kind", "petugas").eq("source_table", table)
    .eq("source_id", log.source_id).eq("chat_id", group.phone).eq("status", "sent").gt("created_at", log.created_at).limit(1));
  if (already.length) throw new AdminError("Pesan ini sudah terkirim.", 409); // only a send after this failure counts
  let err = null;
  try { await waha.sendText(group.phone, petugasText({ name: group.name, roles: group.roles, kind: PETUGAS[table].kind, groupText: TABLES[table].text(row) })); }
  catch { err = "Pengiriman gagal"; }
  unwrap(await admin.from("whatsapp_messages").insert({
    kind: "petugas", source_table: table, source_id: log.source_id, contact_id: group.contactIds[0], chat_id: group.phone,
    status: err === null ? "sent" : "failed", error: err, sent_by: userId,
  }).select("id"));
  if (err !== null) throw new AdminError("Pengiriman ulang gagal.", 502);
}

/** @param {unknown} value @returns {string[]} */
export function parseContactIds(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_CONTACT_IDS || value.some((v) => typeof v !== "string")) throw new AdminError("Format permintaan tidak valid.", 400);
  return value;
}

/** @param {unknown} value @returns {"biasa" | "pengingat"} */
export function parseMode(value) {
  if (value === undefined) return "biasa";
  if (value !== "biasa" && value !== "pengingat") throw new AdminError("Format permintaan tidak valid.", 400);
  return value;
}
