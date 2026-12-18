// frontend/src/lib/staff/dashboard-stats.mjs
// Dashboard aggregates. Each RPC fails on its own so one missing migration never blanks the page.

const DAY_MS = 86_400_000;

/** @param {any} client @param {string} name @param {object} [args] */
async function safeRpc(client, name, args) {
  try {
    const { data, error } = await client.rpc(name, args);
    if (error || !Array.isArray(data)) return null;
    return data;
  } catch {
    return null;
  }
}

/** @param {any} client */
export async function loadDashboardStats(client) {
  const [notifications, pageViews] = await Promise.all([
    safeRpc(client, "notification_category_counts"),
    safeRpc(client, "page_view_summary", { p_days: 90 }),
  ]);
  return {
    notifications: notifications && notifications.map((row) => ({ category: String(row.category), total: Number(row.total) || 0 })),
    pageViews: pageViews && pageViews.map((row) => ({ day: String(row.day), path: String(row.path), views: Number(row.views) || 0 })),
  };
}

/** Today's date in WITA as YYYY-MM-DD. @param {Date} [now] */
export function witaToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** @param {string} date `YYYY-MM-DD` @param {number} n */
export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * @param {{ day: string, path: string, views: number }[]} rows
 * @param {number} days
 * @param {string} today YYYY-MM-DD
 */
export function summarizePageViews(rows, days, today) {
  const end = Date.parse(`${today}T00:00:00Z`);
  const daily = Array.from({ length: days }, (_, index) => ({
    day: new Date(end - (days - 1 - index) * DAY_MS).toISOString().slice(0, 10),
    views: 0,
  }));
  const byDay = new Map(daily.map((entry) => [entry.day, entry]));
  const byPath = new Map();
  let total = 0;
  for (const row of rows) {
    const entry = byDay.get(row.day);
    if (!entry) continue;
    entry.views += row.views;
    total += row.views;
    byPath.set(row.path, (byPath.get(row.path) ?? 0) + row.views);
  }
  const top = [...byPath].map(([path, views]) => ({ path, views }))
    .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path))
    .slice(0, 10);
  return { daily, top, total };
}

/** @param {{ status: string }[]} items */
export function countByStatus(items) {
  const counts = { draft: 0, published: 0, archived: 0 };
  for (const item of items) if (item.status in counts) counts[/** @type {"draft"|"published"|"archived"} */ (item.status)] += 1;
  return counts;
}

/**
 * Published events starting within [now, now + days).
 * @template {{ starts_at?: string | null, status: string }} T
 * @param {T[]} events @param {Date} now @param {number} [days]
 * @returns {T[]}
 */
export function upcomingWithin(events, now, days = 7) {
  const start = now.getTime();
  const end = start + days * DAY_MS;
  return events
    .filter((event) => {
      if (event.status !== "published" || !event.starts_at) return false;
      const at = Date.parse(event.starts_at);
      return at >= start && at < end;
    })
    .sort((a, b) => Date.parse(String(a.starts_at)) - Date.parse(String(b.starts_at)));
}
