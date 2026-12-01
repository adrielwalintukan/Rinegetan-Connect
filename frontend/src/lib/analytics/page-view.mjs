// frontend/src/lib/analytics/page-view.mjs
// Cookie-less page-view counter: one aggregate row per WITA day and public path.
// shortcut: anyone can inflate the numbers by calling the route repeatedly; nothing leaks, but counts may be wrong. Add a rate limit (form_rate_events pattern) if numbers look forged.

/** Devices that opened the staff portal skip counting (set by StaffDashboard). */
export const STAFF_DEVICE_KEY = "rc_staff_device";

/** First path segment of every page under app/(public); "" is the home page. */
export const PUBLIC_PREFIXES = ["", "kegiatan", "kontak", "media", "notifikasi", "pelajari-alkitab", "pelayanan", "sekolah-sabat", "tentang-kami"];

const SEGMENT = /^[a-z0-9-]+$/;
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;
const MAX_BODY = 1024;

/** @param {unknown} raw @returns {string | null} */
export function normalizePagePath(raw) {
  if (typeof raw !== "string" || raw.length > 200 || !raw.startsWith("/")) return null;
  const path = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  if (path === "/") return "/";
  const segments = path.slice(1).split("/");
  if (!segments.every((segment) => SEGMENT.test(segment))) return null;
  return PUBLIC_PREFIXES.includes(segments[0]) && segments[0] !== "" ? path : null;
}

/** @param {Headers} headers */
export function isBotRequest(headers) {
  const agent = headers.get("user-agent") || "";
  const purpose = `${headers.get("sec-purpose") || ""} ${headers.get("purpose") || ""}`;
  return !agent || BOT.test(agent) || /prefetch/i.test(purpose);
}

/**
 * Always answers 204 so counting can never disturb a visitor.
 * @param {Request} request
 * @param {{ createAdmin: () => any }} deps
 */
export async function handlePageView(request, { createAdmin }) {
  const done = () => new Response(null, { status: 204 });
  if (isBotRequest(request.headers)) return done();
  let path = null;
  try {
    const text = await request.text();
    if (text.length <= MAX_BODY) path = normalizePagePath(JSON.parse(text)?.path);
  } catch {
    return done();
  }
  if (!path) return done();
  try {
    const { error } = await createAdmin().rpc("record_page_view", { p_path: path });
    if (error) console.error("record_page_view failed", error.code ?? "unknown");
  } catch (error) {
    console.error("record_page_view failed", error instanceof Error ? error.name : "unknown");
  }
  return done();
}
