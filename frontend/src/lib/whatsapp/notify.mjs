// Server-only: sends a WhatsApp notification to opted-in staff after a public form row is stored.
import { wahaFromEnv } from "./client.mjs";
import { staffNotificationText } from "./messages.mjs";

export const RECIPIENT_FLAG = { prayer_requests: "notify_prayer", visitor_submissions: "notify_visit", study_interest_leads: "notify_study_interest" };

/** Sends one notification and logs the outcome (never the message text). Never throws.
 * @param {any} admin @param {{ sendText: (chatId: string, text: string) => Promise<unknown> }} waha
 * @param {keyof typeof RECIPIENT_FLAG} table @param {any} row @param {{ id: string, phone: string }} recipient
 * @returns {Promise<boolean>} */
export async function sendStaffNotification(admin, waha, table, row, recipient) {
  let error = null;
  try { await waha.sendText(recipient.phone, staffNotificationText(table, row)); }
  catch (e) { error = String((e instanceof Error && e.message) || "Pengiriman gagal").slice(0, 200); }
  try {
    await admin.from("whatsapp_messages").insert({
      kind: "staff_notification", source_table: table, source_id: row.id, recipient_id: recipient.id,
      chat_id: recipient.phone, status: error === null ? "sent" : "failed", error,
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
    for (const recipient of data) {
      if (await sendStaffNotification(admin, waha, table, row, recipient)) result.sent++; else result.failed++;
    }
  } catch { /* notifications must never affect the form response */ }
  return result;
}
