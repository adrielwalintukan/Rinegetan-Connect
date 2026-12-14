// Server-only: sends a WhatsApp notification to opted-in staff after a public form row is stored.
import { WahaError, wahaFromEnv } from "./client.mjs";
import { staffNotificationText } from "./messages.mjs";

export const RECIPIENT_FLAG = { prayer_requests: "notify_prayer", visitor_submissions: "notify_visit", study_interest_leads: "notify_study_interest" };

/** Sends one notification and logs the outcome (never the message text). Never throws.
 * @param {any} admin @param {{ sendText: (chatId: string, text: string) => Promise<unknown> }} waha
 * @param {keyof typeof RECIPIENT_FLAG} table @param {any} row @param {{ id: string, phone: string }} recipient
 * @param {string} [sentBy] admin user id for manual resends
 * @returns {Promise<boolean>} */
export async function sendStaffNotification(admin, waha, table, row, recipient, sentBy) {
  let error = null;
  try { await waha.sendText(recipient.phone, staffNotificationText(table, row)); }
  catch (e) { error = String((e instanceof Error && e.message) || "Pengiriman gagal").slice(0, 200); }
  try {
    await admin.from("whatsapp_messages").insert({
      kind: "staff_notification", source_table: table, source_id: row.id, recipient_id: recipient.id,
      chat_id: recipient.phone, status: error === null ? "sent" : "failed", error, ...(sentBy ? { sent_by: sentBy } : {}),
    });
  } catch { /* the log is best effort; the send result still stands */ }
  return error === null;
}

/** Notifies every active recipient who opted in for this table, one at a time. Never throws.
 * @param {any} admin @param {keyof typeof RECIPIENT_FLAG} table @param {any} row
 * @param {{ waha?: Parameters<typeof sendStaffNotification>[1] | null }} [options] */
export async function notifyStaff(admin, table, row, { waha = wahaFromEnv() } = {}) {
  const result = { sent: 0, failed: 0 };
  try {
    if (!waha) return result;
    const { data, error } = await admin.from("whatsapp_recipients").select("id, phone").eq("active", true).eq(RECIPIENT_FLAG[table], true);
    if (error || !data) return result;
    // After a network/timeout failure skip WAHA for the rest (each call would cost another timeout), but still log for "Kirim ulang".
    let unreachable = false;
    const guarded = { sendText: async (/** @type {string} */ chatId, /** @type {string} */ text) => {
      if (unreachable) throw new WahaError("WAHA tidak terjangkau");
      try { return await waha.sendText(chatId, text); }
      catch (e) { if (e instanceof WahaError && e.status === null) unreachable = true; throw e; }
    } };
    for (const recipient of data) {
      if (await sendStaffNotification(admin, guarded, table, row, recipient)) result.sent++; else result.failed++;
    }
  } catch { /* notifications must never affect the form response */ }
  return result;
}
