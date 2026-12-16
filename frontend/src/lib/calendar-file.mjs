// An iCalendar (.ics) file for one public event, so visitors can save it to their own calendar app.

const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const text = (value) => String(value ?? "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/**
 * @param {{ slug: string, title: string, starts_at: string, ends_at?: string | null, location?: string | null, summary?: string | null }} event
 * @param {string} url absolute page URL of the event
 * @returns {string} CRLF-separated VCALENDAR text; without ends_at the event lasts two hours
 */
export function eventIcs(event, url) {
  const start = new Date(event.starts_at);
  const end = event.ends_at ? new Date(event.ends_at) : new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GMAHK Rinegetan//Kegiatan//ID",
    "BEGIN:VEVENT",
    `UID:${event.slug}@gmahkrinegetan.web.id`,
    `DTSTAMP:${stamp(event.starts_at)}`,
    `DTSTART:${stamp(start.toISOString())}`,
    `DTEND:${stamp(end.toISOString())}`,
    `SUMMARY:${text(event.title)}`,
    event.location ? `LOCATION:${text(event.location)}` : null,
    event.summary ? `DESCRIPTION:${text(event.summary)}` : null,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean).join("\r\n");
}
