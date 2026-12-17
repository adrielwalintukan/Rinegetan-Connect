import sanitizeHtml from "sanitize-html";
import { PublicInputError } from "../api/errors.mjs";
import { whatsappText } from "../worship/services.mjs";

const SITE = "https://gmahkrinegetan.web.id";
const CLOSING = "Mohon hapus pesan ini setelah ditindaklanjuti.";
const ZWSP = "\u200b";

/** Zero-width space after WhatsApp format characters so visitor text cannot bold/italicise itself. */
function escapeWa(text, max) {
  // Cap the raw text first so the cut can never separate a format character from its ZWSP.
  const raw = String(text ?? "").slice(0, max);
  return raw.replace(/([*_~`])/g, `$1${ZWSP}`).replace(/(\r?\n[ \t]*){3,}/g, "\n\n");
}

/**
 * Indonesian mobile number (0812…, +62 812…, 62812…) to a WAHA chat id.
 * @param {string} raw
 * @returns {string} `628…@c.us`
 */
export function normalizePhone(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  const national = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  // shortcut: accepts mobile numbers only (628 + 7-12 digits); landlines are rejected.
  if (!/^628\d{7,12}$/.test(national)) throw new PublicInputError("Nomor WhatsApp tidak valid.");
  return `${national}@c.us`;
}

const formatCreatedAt = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("id-ID", { timeZone: "Asia/Makassar", dateStyle: "long", timeStyle: "short" }) + " WITA";
};

const TABLES = {
  prayer_requests: { title: "Permohonan Doa Baru", tab: "prayer", message: "request", max: 2000 },
  visitor_submissions: { title: "Pendaftaran Kunjungan Baru", tab: "visit", message: "message", max: 1000 },
  study_interest_leads: { title: "Minat Belajar Alkitab Baru", tab: "interest", message: "message", max: 1000 },
};

/**
 * @param {"prayer_requests" | "visitor_submissions" | "study_interest_leads"} table
 * @param {Record<string, any>} row
 */
export function staffNotificationText(table, row) {
  const spec = TABLES[table];
  const lines = [`*${spec.title}*`, "", `Nama: ${escapeWa(row.name, 100) || "Anonim"}`, `Kontak: ${escapeWa(row.contact, 254) || "-"}`];
  if (table === "prayer_requests") lines.push(`Ingin dihubungi: ${row.wants_contact ? "Ya" : "Tidak"}`);
  if (table === "visitor_submissions") {
    if (row.visit_date) lines.push(`Tanggal kunjungan: ${row.visit_date}`);
    if (row.party_size) lines.push(`Jumlah orang: ${row.party_size}`);
  }
  const body = escapeWa(row[spec.message], spec.max);
  if (body) lines.push("", body);
  lines.push("", `Diterima: ${formatCreatedAt(row.created_at)}`, `${SITE}/staff?tab=${spec.tab}`, "", CLOSING);
  return lines.join("\n");
}

/** @param {Record<string, any>} service */
export function worshipGroupText(service) {
  return `${whatsappText(service)}\n\n${SITE}/kegiatan`;
}

const ENTITIES = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ", "&amp;": "&" };
const ANNOUNCEMENT_MAX = 1000;

/** @param {{ title: string, summary?: string | null, body?: string | null }} announcement */
export function announcementGroupText(announcement) {
  const plain = (html) => sanitizeHtml(String(html ?? "").replace(/<\/(p|div|li|h[1-6]|tr|blockquote|ul|ol)>|<br\s*\/?>/gi, "\n"), { allowedTags: [], allowedAttributes: {} })
    .replace(/&(lt|gt|quot|#39|nbsp|amp);/g, (m) => ENTITIES[m]).replace(/\u00a0/g, " ").trim();
  let text = plain(announcement.summary) || plain(announcement.body);
  if (text.length > ANNOUNCEMENT_MAX) text = `${text.slice(0, ANNOUNCEMENT_MAX - 1)}…`;
  text = escapeWa(text, Infinity);
  return [`*${escapeWa(announcement.title, 200)}*`, ...(text ? ["", text] : []), "", SITE].join("\n");
}

const EVENT_SUMMARY_MAX = 1000;

/** @param {{ title: string, slug: string, starts_at: string, ends_at?: string | null, all_day?: boolean, venue?: string | null, summary?: string | null }} event */
export function eventGroupText(event) {
  const when = new Date(event.starts_at);
  const opts = { timeZone: "Asia/Makassar" };
  const date = when.toLocaleDateString("id-ID", { ...opts, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = event.all_day ? "" : `, ${when.toLocaleTimeString("id-ID", { ...opts, hour: "2-digit", minute: "2-digit", hour12: false })} WITA`;
  let summary = String(event.summary ?? "").trim();
  if (summary.length > EVENT_SUMMARY_MAX) summary = `${summary.slice(0, EVENT_SUMMARY_MAX - 1)}…`;
  return [`*${escapeWa(event.title, 200)}*`, date + time, ...(event.venue ? [`Tempat: ${escapeWa(event.venue, 200)}`] : []),
    ...(summary ? ["", escapeWa(summary, Infinity)] : []), "", `${SITE}/kegiatan/${event.slug}`].join("\n");
}

/** Group text for a repeat send: the normal text under a reminder heading, without its leading megaphone. @param {string} groupText */
export function reminderText(groupText) {
  return `📢 Mengingatkan kembali:\n${groupText.replace(/^📢 /, "")}`;
}

/** @param {{ name: string, roles: string[], kind: "ibadah" | "kegiatan", groupText: string, reminder?: boolean }} input */
export function petugasText({ name, roles, kind, groupText, reminder = false }) {
  return `Shalom, ${escapeWa(name, 120)}. ${reminder ? "Mengingatkan kembali, " : ""}Anda bertugas sebagai *${roles.map((r) => escapeWa(r, 80)).join(", ")}* pada ${kind} ini.\n\n${groupText}`;
}
