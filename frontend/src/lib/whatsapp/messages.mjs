import sanitizeHtml from "sanitize-html";
import { PublicInputError } from "../api/errors.mjs";
import { whatsappText } from "../worship/services.mjs";

const SITE = "https://gmahkrinegetan.web.id";
const CLOSING = "Mohon hapus pesan ini setelah ditindaklanjuti.";
const ZWSP = "\u200b";

/** Zero-width space after WhatsApp format characters so visitor text cannot bold/italicise itself. */
function escapeWa(text) {
  return String(text ?? "").replace(/([*_~`])/g, `$1${ZWSP}`).replace(/\n{3,}/g, "\n\n");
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

const formatCreatedAt = (value) =>
  new Date(value).toLocaleString("id-ID", { timeZone: "Asia/Makassar", dateStyle: "long", timeStyle: "short" }) + " WITA";

const TABLES = {
  prayer_requests: { title: "Permohonan Doa Baru", tab: "prayer", message: "request" },
  visitor_submissions: { title: "Pendaftaran Kunjungan Baru", tab: "visit", message: "message" },
  study_interest_leads: { title: "Minat Belajar Alkitab Baru", tab: "interest", message: "message" },
};

/**
 * @param {"prayer_requests" | "visitor_submissions" | "study_interest_leads"} table
 * @param {Record<string, any>} row
 */
export function staffNotificationText(table, row) {
  const spec = TABLES[table];
  const lines = [`*${spec.title}*`, "", `Nama: ${escapeWa(row.name) || "Anonim"}`, `Kontak: ${escapeWa(row.contact) || "-"}`];
  if (table === "prayer_requests") lines.push(`Ingin dihubungi: ${row.wants_contact ? "Ya" : "Tidak"}`);
  if (table === "visitor_submissions") {
    if (row.visit_date) lines.push(`Tanggal kunjungan: ${row.visit_date}`);
    if (row.party_size) lines.push(`Jumlah orang: ${row.party_size}`);
  }
  const body = escapeWa(row[spec.message]);
  if (body) lines.push("", body);
  lines.push("", `Diterima: ${formatCreatedAt(row.created_at)}`, `${SITE}/staff?tab=${spec.tab}`, "", CLOSING);
  return lines.join("\n");
}

/** @param {Record<string, any>} service */
export function worshipGroupText(service) {
  return `${whatsappText(service)}\n\n${SITE}/kegiatan`;
}

/** @param {{ title: string, summary?: string | null, body?: string | null }} announcement */
export function announcementGroupText(announcement) {
  const plain = (html) => sanitizeHtml(html ?? "", { allowedTags: [], allowedAttributes: {} }).trim();
  const text = escapeWa(plain(announcement.summary) || plain(announcement.body));
  return [`*${escapeWa(announcement.title)}*`, ...(text ? ["", text] : []), "", SITE].join("\n");
}
