// frontend/src/lib/notifications/sender.mjs
// P5-004: turns the outbox into Web Push messages. The database functions decide who is due and apply the
// frequency cap; this file only sends and reports. A message carries a title and a same-site path, nothing else,
// and nothing here logs an endpoint, a key or a title.

const CONCURRENCY = 10;

/** VAPID settings from the environment, or null when push is not configured. @param {Record<string, string | undefined>} env */
export function vapidFromEnv(env) {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return null;
  return { subject, publicKey, privateKey };
}

/** 404/410 mean the device is gone, 429/5xx and network errors are worth another try, any other 4xx is final. @param {unknown} error */
export function classifyFailure(error) {
  const code = typeof error === "object" && error && "statusCode" in error ? Number(error.statusCode) : null;
  if (code === 404 || code === 410) return { result: "gone", code };
  if (code === null || !Number.isFinite(code) || code === 429 || code >= 500) return { result: "retry", code: code && Number.isFinite(code) ? code : null };
  return { result: "failed", code };
}

/**
 * @param {{ admin: { rpc: (name: string, args?: object) => PromiseLike<{ data: any, error: any }> },
 *           send: (subscription: object, payload: string, options: object) => Promise<{ statusCode?: number }>,
 *           vapid: { subject: string, publicKey: string, privateKey: string },
 *           limit?: number }} deps
 */
export async function runDispatch({ admin, send, vapid, limit = 100 }) {
  const fanned = await admin.rpc("notification_fan_out");
  if (fanned.error) throw new Error("notification_fan_out_failed");
  const due = await admin.rpc("notification_due_deliveries", { p_limit: limit });
  if (due.error) throw new Error("notification_due_failed");

  const summary = { queued: Number(fanned.data) || 0, attempted: 0, sent: 0, retry: 0, failed: 0, gone: 0 };
  const rows = Array.isArray(due.data) ? due.data : [];

  const deliver = async (row) => {
    let outcome;
    try {
      const response = await send(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify({ title: row.title, url: row.url }),
        { vapidDetails: vapid, TTL: 60 * 60 * 24, urgency: "normal" },
      );
      outcome = { result: "sent", code: response?.statusCode ?? 201 };
    } catch (error) {
      outcome = classifyFailure(error);
    }
    summary.attempted += 1;
    summary[outcome.result] += 1;
    const marked = await admin.rpc("notification_mark_delivery", { p_id: row.id, p_result: outcome.result, p_code: outcome.code });
    if (marked.error) throw new Error("notification_mark_failed");
  };

  for (let start = 0; start < rows.length; start += CONCURRENCY) {
    await Promise.all(rows.slice(start, start + CONCURRENCY).map(deliver));
  }
  return summary;
}
