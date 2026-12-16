import { can, ENTITY_MODULE } from "./permissions.mjs";
import { isActive } from "../public/announcements.mjs";
import { serviceTitle, formatServiceDate, formatTimeRange } from "../worship/services.mjs";

export function announcementSources(events, worship, permissions, now = new Date()) {
  const rows = [
    ...events.map(row => ({
      ...row, source: "events", kind: "Kegiatan",
      when: new Date(row.starts_at).toLocaleString("id-ID", { timeZone: "Asia/Makassar", dateStyle: "medium", timeStyle: "short" }),
    })),
    ...worship.map(row => ({
      ...row, source: "worship_services", kind: "Ibadah", slug: "", title: serviceTitle(row),
      when: `${formatServiceDate(row.service_date)}, ${formatTimeRange(row)}`,
    })),
  ];
  return {
    linked: rows.filter(row => row.announce),
    available: rows.filter(row => !row.announce && isActive(row, now) && can(permissions, `${ENTITY_MODULE[row.source]}.kelola`)),
  };
}
