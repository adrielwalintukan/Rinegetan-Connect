import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { runDispatch, vapidFromEnv, type DispatchSummary } from "@/lib/notifications/sender";

/** Runs one dispatch with the real push library. Returns null when push is not configured on this server. */
export async function dispatchNow(): Promise<DispatchSummary | null> {
  const vapid = vapidFromEnv(process.env);
  if (!vapid || !process.env.SUPABASE_SECRET_KEY) return null;
  const { sendNotification } = await import("web-push");
  return runDispatch({ admin: createSupabaseAdminClient(), send: sendNotification, vapid });
}

/** Runs after a Staff save: sends whatever the save put in the outbox. A push problem never fails the save; the cron retries. */
export async function sendPendingNotifications(): Promise<void> {
  try {
    await dispatchNow();
  } catch {
    console.error("notifikasi setelah simpan gagal; akan diulang oleh cron");
  }
}
