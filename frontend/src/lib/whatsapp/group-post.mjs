// Server-only: posts a worship roster or published announcement (optional flyer) to the congregation WhatsApp group.
import sharp from "sharp";
import { AdminError, requireWaha, unwrap } from "./admin.mjs";
import { announcementGroupText, worshipGroupText } from "./messages.mjs";

const TABLES = {
  announcements: { columns: "id, title, summary, body, status, cover_asset_id", text: announcementGroupText },
  worship_services: { columns: "*", text: worshipGroupText },
};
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
  return {
    preview: TABLES[table].text(row),
    hasImage: table === "announcements" && Boolean(row.cover_asset_id) && Boolean(await loadFlyerJpeg(admin, row.cover_asset_id).catch(() => null)),
    last: last ? { created_at: last.created_at, sent_by_name: profile?.display_name ?? null } : null,
  };
}

/** @param {any} admin @param {any} waha @param {keyof typeof TABLES} table @param {string} id @param {string} userId */
export async function sendGroupPost(admin, waha, table, id, userId) {
  requireWaha(waha);
  const row = await loadSource(admin, table, id);
  const { group_chat_id: chatId } = unwrap(await admin.from("whatsapp_settings").select("group_chat_id").eq("id", 1).single());
  if (!chatId) throw new AdminError("Grup WhatsApp belum dipilih.", 409);
  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
  const recent = unwrap(await admin.from("whatsapp_messages").select("id").eq("kind", "group_post").eq("source_table", table)
    .eq("source_id", id).eq("status", "sent").gte("created_at", since).limit(1));
  if (recent.length) throw new AdminError("Sudah dikirim barusan. Tunggu sebentar sebelum mengirim lagi.", 409);

  const text = TABLES[table].text(row);
  const flyer = table === "announcements" ? await loadFlyerJpeg(admin, row.cover_asset_id).catch(() => null) : null;
  let error = null;
  try { if (flyer) await waha.sendImage(chatId, flyer, text); else await waha.sendText(chatId, text); }
  catch (e) { error = String((e instanceof Error && e.message) || "Pengiriman gagal").slice(0, 200); }
  unwrap(await admin.from("whatsapp_messages").insert({
    kind: "group_post", source_table: table, source_id: id, chat_id: chatId,
    status: error === null ? "sent" : "failed", error, sent_by: userId,
  }).select("id"));
  if (error !== null) throw new AdminError("Gagal mengirim ke WhatsApp. Coba lagi nanti.", 502);
}
