import { filledRoles, formatServiceDate, formatTimeRange, rosterText, serviceTitle } from "../worship/services.mjs";
import { witaToday } from "../staff/dashboard-stats.mjs";

export function isActive(row, now = new Date()) {
  if (row.status !== "published") return false;
  if (row.ends_at) return Date.parse(row.ends_at) >= now.getTime();
  if (row.service_date) return row.service_date >= witaToday(now);
  if (!row.published_at) return false;
  const until = row.visible_until || witaToday(new Date(Date.parse(row.published_at) + 30 * 86400000));
  return until >= witaToday(now);
}

function item(row, kind, at, date_label, href) {
  return {
    kind, id: row.id, title: row.title, summary: row.summary || "", date_label,
    sort_at: new Date(at).toISOString(), href,
    image_url: row.image_url ?? null, image_alt: row.image_alt || "",
  };
}

export function announcementFeed(notes, events, worship, now = new Date()) {
  const active = row => isActive(row, now);
  const announced = row => row.announce && active(row);
  const agenda = [
    ...events.filter(announced).map(row => item(row, "kegiatan", row.starts_at,
      [row.date, row.time].filter(Boolean).join(", "), `/kegiatan/${row.slug}`)),
    ...worship.filter(announced).map(row => item({
      ...row, title: serviceTitle(row), summary: rosterText(filledRoles(row)), image_url: row.flyer_url,
    }, "ibadah", `${row.service_date}T${row.start_time}+08:00`,
    `${formatServiceDate(row.service_date)}, ${formatTimeRange(row)}`, `/kegiatan#ibadah-${row.id}`)),
  ];
  const news = notes.filter(active).map(row => item(row, "pengumuman", row.published_at,
    formatServiceDate(witaToday(new Date(row.published_at))), `/pengumuman/${row.slug}`));
  return [
    ...agenda.sort((a, b) => a.sort_at.localeCompare(b.sort_at)),
    ...news.sort((a, b) => b.sort_at.localeCompare(a.sort_at)),
  ];
}

export function homeHighlights(feed) {
  const news = feed.filter(row => row.kind === "pengumuman");
  const agenda = feed.filter(row => row.kind !== "pengumuman");
  return [...agenda.slice(0, Math.max(3, 6 - news.length)), ...news].slice(0, 6);
}
