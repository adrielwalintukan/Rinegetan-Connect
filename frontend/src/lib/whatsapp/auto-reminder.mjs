// Server-only: daily H-1 WhatsApp reminders for events and worship services that opted in (called by the cron route).
import { sendGroupPost } from "./group-post.mjs";
import { AdminError, unwrap } from "./admin.mjs";
import { addDays, witaToday } from "../staff/dashboard-stats.mjs";

export const AUTO_DEDUPE_MS = 20 * 60 * 60 * 1000;
export { addDays, witaToday as witaDate };

/** Sends tomorrow's opted-in reminders; one source failing never stops the rest. Never returns or logs phone numbers.
 * @param {any} admin @param {any} waha @param {Date} [now] */
export async function runAutoReminders(admin, waha, now = new Date()) {
  const tomorrow = addDays(witaToday(now), 1);
  const dayAfter = addDays(tomorrow, 1);
  const worship = unwrap(await admin.from("worship_services").select("id").eq("status", "published").eq("auto_reminder", true).eq("service_date", tomorrow));
  const events = unwrap(await admin.from("events").select("id").eq("status", "published").eq("auto_reminder", true)
    .gte("starts_at", `${tomorrow}T00:00:00+08:00`).lt("starts_at", `${dayAfter}T00:00:00+08:00`));
  const sources = [...worship.map((r) => ["worship_services", r.id]), ...events.map((r) => ["events", r.id])];
  const out = { due: sources.length, sent: 0, failed: 0, skipped: 0, petugas: { sent: 0, failed: 0 } };
  const since = new Date(now.getTime() - AUTO_DEDUPE_MS).toISOString();
  for (const [table, id] of sources) {
    try {
      const done = unwrap(await admin.from("whatsapp_messages").select("id").eq("kind", "group_post").eq("source_table", table)
        .eq("source_id", id).is("sent_by", null).gte("created_at", since).limit(1));
      if (done.length) { out.skipped++; continue; }
      const { petugas } = await sendGroupPost(admin, waha, table, id, null, "all", "pengingat");
      out.sent++; out.petugas.sent += petugas.sent; out.petugas.failed += petugas.failed;
    } catch (e) { // a failed group send is logged by sendGroupPost and not retried; AdminError texts are fixed, so no numbers
      out.failed++;
      console.error("whatsapp/pengingat source failed:", table, e instanceof AdminError ? e.message : "error");
    }
  }
  return out;
}
