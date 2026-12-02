// frontend/src/lib/staff/portal-header.mjs
// Global search and notifications for the Staff portal header. Both work on data the page already loaded.
import { formatServiceDate, serviceType } from "../worship/services.mjs";
import { can } from "./permissions.mjs";

const DAY_MS = 86_400_000;
const STATUS = { draft: "Draft", published: "Terbit", archived: "Arsip" };

/** Lowercase without diacritics so "Pengumuman" matches "pengumuman" and "é" matches "e". @param {unknown} value */
const norm = (value) => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * @typedef {{ key: string, group: string, label: string, hint: string, tab: string }} SearchEntry
 * @param {{ tabs: { id: string, label: string }[], sources: Record<string, any[] | undefined> }} input
 * @returns {SearchEntry[]}
 */
export function buildSearchIndex({ tabs, sources }) {
  const allowed = new Set(tabs.map((tab) => tab.id));
  /** @type {SearchEntry[]} */
  const entries = tabs.map((tab) => ({ key: `menu:${tab.id}`, group: "Menu", label: tab.label, hint: "Buka menu", tab: tab.id }));
  /** @param {string} tab @param {string} group @param {any[] | undefined} rows @param {(row: any) => [string, string]} pick */
  const add = (tab, group, rows, pick) => {
    if (!allowed.has(tab)) return;
    for (const row of rows ?? []) {
      const [label, hint] = pick(row);
      if (label) entries.push({ key: `${tab}:${row.id}`, group, label, hint, tab });
    }
  };
  add("announcements", "Pengumuman", sources.announcements, (row) => [row.title, STATUS[/** @type {"draft"} */ (row.status)] ?? ""]);
  add("events", "Kegiatan", sources.events, (row) => [row.title, STATUS[/** @type {"draft"} */ (row.status)] ?? ""]);
  add("schedules", "Jadwal Rutin", sources.schedules, (row) => [row.title, STATUS[/** @type {"draft"} */ (row.status)] ?? ""]);
  add("courses", "Pelajari Alkitab", sources.courses, (row) => [row.title, "Course"]);
  add("courses", "Pelajari Alkitab", sources.lessons, (row) => [row.title, `Lesson ${row.position ?? ""}`.trim()]);
  add("worship", "Jadwal Pelayanan", sources.worship, (row) => [
    `${serviceType(row.service_type).label}, ${formatServiceDate(row.service_date)}`, row.location ?? "",
  ]);
  return entries;
}

/**
 * Every word of the query must appear; titles that start with the query rank first, then word starts, then menus.
 * @param {SearchEntry[]} index @param {string} query @param {number} [limit]
 */
export function searchIndex(index, query, limit = 8) {
  const q = norm(query);
  if (!q) return [];
  const words = q.split(/\s+/);
  return index
    .map((entry) => {
      const label = norm(entry.label);
      const haystack = `${label} ${norm(entry.hint)} ${norm(entry.group)}`;
      if (!words.every((word) => haystack.includes(word))) return null;
      const rank = label.startsWith(q) ? 0 : label.split(/\s+/).some((part) => part.startsWith(words[0])) ? 1 : 2;
      return { entry, rank: rank * 2 + (entry.group === "Menu" ? 0 : 1) };
    })
    .filter((hit) => hit !== null)
    .sort((a, b) => a.rank - b.rank || a.entry.label.localeCompare(b.entry.label, "id"))
    .slice(0, limit)
    .map((hit) => hit.entry);
}

/**
 * Real items that need a Staff member's attention. Pastoral requests carry no name or message (privacy).
 * @typedef {{ key: string, tab: string, title: string, detail: string, at: string }} StaffNotification
 * @param {{ permissions: string[], prayer?: any[], visits?: any[], interest?: any[], imports?: any[], worship?: any[], today: string }} input
 * @returns {StaffNotification[]}
 */
export function buildStaffNotifications({ permissions, prayer = [], visits = [], interest = [], imports = [], worship = [], today }) {
  /** @type {StaffNotification[]} */
  const items = [];
  if (can(permissions, "pastoral.doa")) for (const row of prayer) if (row.status === "new") items.push({ key: `prayer:${row.id}`, tab: "prayer", title: "Permohonan doa baru", detail: "Belum ditindaklanjuti", at: row.created_at });
  if (can(permissions, "pastoral.kunjungan")) for (const row of visits) if (row.status === "new") items.push({ key: `visit:${row.id}`, tab: "visit", title: "Rencana kunjungan baru", detail: "Belum dihubungi", at: row.created_at });
  if (can(permissions, "pastoral.minat")) for (const row of interest) if (row.status === "new") items.push({ key: `interest:${row.id}`, tab: "interest", title: "Minat belajar baru", detail: "Belum dihubungi", at: row.created_at });
  if (can(permissions, "pelajaran.setujui_impor")) for (const row of imports) if (row.status === "pending") items.push({ key: `import:${row.id}`, tab: "courses", title: "Impor materi menunggu persetujuan", detail: String(row.course_title ?? ""), at: row.created_at });
  const start = Date.parse(`${today}T00:00:00Z`);
  for (const row of worship) {
    const at = Date.parse(`${row.service_date}T00:00:00Z`);
    if (row.status === "draft" && at >= start && at < start + 7 * DAY_MS) {
      items.push({ key: `worship:${row.id}`, tab: "worship", title: "Jadwal pelayanan belum terbit", detail: `${serviceType(row.service_type).label}, ${formatServiceDate(row.service_date)}`, at: row.updated_at ?? `${row.service_date}T00:00:00Z` });
    }
  }
  return items.filter((item) => item.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 20);
}

/** @param {{ at: string }[]} items @param {string | null} lastSeen ISO time the bell was last opened */
export function unreadCount(items, lastSeen) {
  const seen = lastSeen ? Date.parse(lastSeen) : NaN;
  return Number.isNaN(seen) ? items.length : items.filter((item) => Date.parse(item.at) > seen).length;
}

/** @param {string} at @param {Date} [now] */
export function relativeTime(at, now = new Date()) {
  const minutes = Math.floor((now.getTime() - Date.parse(at)) / 60_000);
  if (Number.isNaN(minutes)) return "";
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} jam lalu`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / 1440)} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", year: "numeric" }).format(new Date(at));
}

/** Two initials from the part of an email before "@" ("budi.santoso@x" -> "BS"). @param {string} email */
export function initialsFromEmail(email) {
  const parts = String(email).split("@")[0].split(/[._\-+\d]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "S";
}
