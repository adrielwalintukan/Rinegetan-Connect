// frontend/src/lib/worship/services.mjs
// Duty roster (Jadwal Pelayanan): service types, form templates, WhatsApp text and public helpers.

const GENERAL = [
  { role: "Pembawa Acara" },
  { role: "Doa Buka" },
  { role: "Lagu Pujian" },
  { role: "Pembawa Renungan" },
];

/** Types and default roles as confirmed by the owner (spec §7.1–7.2). */
export const SERVICE_TYPES = [
  {
    type: "sabat",
    label: "Ibadah Sabat",
    template: [
      { section: "Acara Rumah Tangga", role: "Keluarga" },
      { section: "Acara Sekolah Sabat", role: "Petugas" },
      { section: "Acara Sekolah Sabat", role: "Anggota Bekerja" },
      { section: "Lagu Special Khotbah", role: "Penyanyi" },
      { section: "Acara Khotbah", role: "Khotbah" },
      { section: "Acara Khotbah", role: "Pembawa Acara" },
      { section: "Acara Khotbah", role: "Doa Syafaat" },
      { section: "Acara Khotbah", role: "Doa Penatalayanan" },
      { section: "Acara Khotbah", role: "Ayat Tema" },
      { section: "Acara Khotbah", role: "Bacaan Penatalayanan" },
      { section: "Acara Khotbah", role: "Ayat Bersahutan" },
      { section: "Pelayanan Persembahan", role: "Petugas Persembahan" },
    ],
  },
  { type: "pemuda_advent", label: "Pemuda Advent / Tutup Sabat", template: GENERAL },
  { type: "rabu_malam", label: "Ibadah Rabu Malam", template: GENERAL },
  { type: "dorkas_rumah_tangga", label: "Dorkas & Rumah Tangga", template: GENERAL, home: true },
  { type: "adventist_pria", label: "Adventist Pria", template: GENERAL, home: true },
  { type: "bwa", label: "Bakti Wanita Advent (BWA)", shortLabel: "BWA", template: GENERAL, home: true },
  { type: "kelompok_kecil", label: "Kelompok Kecil (Care Group)", template: GENERAL, home: true },
];

/** Starting suggestions for the Kelompok Kecil field (owner, 2026-12-04). Staff can type any other group. */
export const SMALL_GROUPS = ["Yakub", "Israel", "Abigail", "Debora", "Maranatha", "Imanuel"];

/** "Kelompok Kecil Israel" when a small group is named, else the type's label. @param {{ service_type: string, small_group?: string | null }} service */
export function serviceTitle(service) {
  return service.service_type === "kelompok_kecil" && service.small_group ? `Kelompok Kecil ${service.small_group}` : serviceType(service.service_type).label;
}

/** SMALL_GROUPS first, then groups saved before, ignoring case. @param {{ small_group?: string | null }[]} services */
export function smallGroupSuggestions(services) {
  const seen = new Set(SMALL_GROUPS.map((name) => name.toLowerCase()));
  const extra = [];
  for (const { small_group: name } of services) {
    if (name && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      extra.push(name);
    }
  }
  return [...SMALL_GROUPS, ...extra];
}

/** Roles shown first on public cards. */
const LEAD_ROLES = ["Khotbah", "Pembawa Renungan"];

/** @param {string} type */
export function serviceType(type) {
  return SERVICE_TYPES.find((entry) => entry.type === type) ?? SERVICE_TYPES[0];
}

/** @param {string} type @returns {{ section?: string, role: string, names: string[] }[]} */
export function templateRoles(type) {
  return serviceType(type).template.map((entry) => ({ ...entry, names: [] }));
}

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabat"];

/** "Sabat, 5 Desember 2026" — the weekday is derived from the date, never typed. @param {string} isoDate */
export function formatServiceDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${DAYS[weekday]}, ${day} ${MONTHS[month - 1]} ${year}`;
}

/** Only Sabbath and Wednesday-evening services have a fixed weekday (owner, 2026-12-01). */
const FIXED_WEEKDAY = { sabat: 6, rabu_malam: 3 };

/** Warning text when a fixed-day service is dated on another weekday, else null. @param {string} type @param {string} isoDate */
export function weekdayWarning(type, isoDate) {
  const expected = FIXED_WEEKDAY[/** @type {keyof typeof FIXED_WEEKDAY} */ (type)];
  if (expected === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === expected ? null : `Tanggal ini hari ${DAYS[weekday]}, bukan ${DAYS[expected]}. Periksa kembali tanggalnya.`;
}

/** "19.00" from "19:00" or "19:00:00". @param {string | null | undefined} time */
export function formatTime(time) {
  return time ? time.slice(0, 5).replace(":", ".") : "";
}

/** @param {{ start_time: string, end_time?: string | null }} service */
export function formatTimeRange(service) {
  const start = formatTime(service.start_time);
  return service.end_time ? `${start}–${formatTime(service.end_time)} WITA` : `${start} WITA`;
}

/** Roles that have at least one name, in their saved order. @param {{ roles?: any[] }} service */
export function filledRoles(service) {
  return (service.roles ?? []).filter((role) => Array.isArray(role.names) && role.names.length > 0);
}

/** The one or two people a public card shows before "Lihat semua petugas". */
export function leadRoles(service) {
  const filled = filledRoles(service);
  // No stand-in: without a preacher the card shows nobody rather than an unrelated role (owner, 2026-12-04).
  return filled.filter((role) => LEAD_ROLES.includes(role.role)).slice(0, 2);
}

/** Filled roles that the card's lead summary does not already show. */
export function otherRoles(service) {
  const lead = leadRoles(service);
  return filledRoles(service).filter((role) => !lead.includes(role));
}

/**
 * Trims every text, drops blank names and rows without a role label. Roles without names are kept.
 * @param {Record<string, any>} form
 */
export function normalizeWorshipForm(form) {
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const optional = (value) => text(value) || null;
  return {
    service_type: text(form.service_type),
    service_date: text(form.service_date),
    start_time: text(form.start_time),
    end_time: optional(form.end_time),
    location: text(form.location),
    host_family: optional(form.host_family),
    small_group: form.service_type === "kelompok_kecil" ? text(form.small_group).replace(/\s+/g, " ").slice(0, 60).trim() || null : null,
    flyer_asset_id: optional(form.flyer_asset_id),
    notes: optional(form.notes),
    status: text(form.status) || "draft",
    announce: form.announce === true,
    roles: (Array.isArray(form.roles) ? form.roles : [])
      .map((role) => ({
        ...(text(role.section) ? { section: text(role.section) } : {}),
        role: text(role.role),
        names: (Array.isArray(role.names) ? role.names : []).map(text).filter(Boolean),
      }))
      .filter((role) => role.role),
  };
}

/** Next week's draft: same type, time, place and roles; names cleared. @param {Record<string, any>} service */
export function duplicateForNextWeek(service) {
  const [year, month, day] = String(service.service_date).split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 7)).toISOString().slice(0, 10);
  return {
    service_type: service.service_type,
    service_date: next,
    start_time: String(service.start_time).slice(0, 5),
    end_time: service.end_time ? String(service.end_time).slice(0, 5) : null,
    location: service.location,
    host_family: null,
    small_group: service.small_group ?? null,
    flyer_asset_id: null,
    notes: null,
    status: "draft",
    roles: (service.roles ?? []).map((role) => ({ ...role, names: [] })),
  };
}

/** Start time of the latest entry of the same type, for the form default. */
export function lastStartTime(services, type) {
  const latest = services
    .filter((service) => service.service_type === type)
    .sort((a, b) => String(b.service_date).localeCompare(String(a.service_date)))[0];
  return latest ? String(latest.start_time).slice(0, 5) : "";
}

/** Published services from `today` through `days` days ahead, soonest first. */
export function upcomingServices(services, today, days = 14) {
  const [year, month, day] = today.split("-").map(Number);
  const last = new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
  return services
    .filter((service) => service.status === "published" && service.service_date >= today && service.service_date <= last)
    .sort((a, b) => `${a.service_date} ${a.start_time}`.localeCompare(`${b.service_date} ${b.start_time}`));
}

/** "Pembawa Acara: A · Khotbah: B, C" for the given roles. @param {{ role: string, names: string[] }[]} roles */
export const rosterText = (roles) => roles.map((role) => `${role.role}: ${role.names.join(", ")}`).join(" · ");

/** WITA "YYYY-MM-DD HH:MM" of a timestamp, comparable with a service's date and time. @param {string} iso */
const witaKey = (iso) => new Date(Date.parse(iso) + 8 * 3600e3).toISOString().slice(0, 16).replace("T", " ");

/**
 * Home "Kegiatan yang akan datang": events that have not ended and published services, soonest first.
 * A service becomes an event-card shape so the section renders both the same way.
 * @param {any[] | null} events from getPublishedEvents @param {any[]} services from getUpcomingWorshipServices
 */
export function homeAgenda(events, services, now = new Date(), limit = 6) {
  const upcoming = (events ?? [])
    .filter((event) => Date.parse(event.ends_at ?? event.starts_at) >= now.getTime())
    .map((event) => ({ key: witaKey(event.starts_at), card: event.slug ? { ...event, href: `/kegiatan/${event.slug}` } : event }));
  const worship = services.map((service) => ({
    key: `${service.service_date} ${formatTime(service.start_time).replace(".", ":")}`,
    card: {
      id: `ibadah-${service.id}`,
      title: serviceTitle(service),
      category: "Ibadah",
      href: `/kegiatan#ibadah-${service.id}`,
      image_url: service.flyer_url ?? null,
      start_date: formatServiceDate(service.service_date),
      start_time: formatTimeRange(service),
      location: service.location,
      summary: rosterText(leadRoles(service)) || service.notes || "",
    },
  }));
  return [...upcoming, ...worship].sort((a, b) => a.key.localeCompare(b.key)).slice(0, limit).map((entry) => entry.card);
}

/**
 * Pengumuman Jemaat strip: the soonest service ticked "announce" (with its whole roster), then the newest announcement.
 * @param {any[]} announcements newest first @param {any[]} services upcoming, soonest first
 */
export function homeAnnouncements(announcements, services) {
  const service = services.find((entry) => entry.announce);
  return [
    ...(service ? [{
      id: `ibadah-${service.id}`,
      title: serviceTitle(service),
      body: rosterText(filledRoles(service)),
      date_label: `${formatServiceDate(service.service_date)}, ${formatTimeRange(service)}`,
    }] : []),
    ...announcements.slice(0, 1),
  ];
}

/** Entries that share type, date and time with another entry (possible duplicates). */
export function possibleDuplicates(services) {
  const seen = new Map();
  for (const service of services) {
    const key = `${service.service_type}|${service.service_date}|${String(service.start_time).slice(0, 5)}`;
    seen.set(key, [...(seen.get(key) ?? []), service.id]);
  }
  return new Set([...seen.values()].filter((ids) => ids.length > 1).flat());
}

/**
 * WhatsApp-ready text in the format the church already uses. Bold uses WhatsApp *asterisks*.
 * @param {Record<string, any>} service
 */
export function whatsappText(service) {
  const info = serviceType(service.service_type);
  const lines = [];
  if (info.type === "sabat") {
    lines.push(`📢 *Jadwal Pelayanan ${info.label}*`, `_${formatServiceDate(service.service_date)}_`);
  } else {
    lines.push(`📢 *INFO ${(service.small_group && info.type === "kelompok_kecil" ? serviceTitle(service) : info.shortLabel ?? info.label).toUpperCase()}:*`, "", `_${formatServiceDate(service.service_date)}_`);
  }
  lines.push(`_Jam ${formatTimeRange(service)}_`);
  if (service.host_family) lines.push(`atas nama *${service.host_family}*`);
  lines.push(`${info.home ? "di" : "Tempat:"} *${service.location}*`);

  let section = null;
  for (const role of filledRoles(service)) {
    if (role.section && role.section !== section) {
      section = role.section;
      lines.push("", `*${section.toUpperCase()}:*`);
    } else if (!role.section && section !== "") {
      section = "";
      lines.push("");
    }
    lines.push(`*${role.role}:*`);
    if (role.names.length > 1) role.names.forEach((name, index) => lines.push(`${index + 1}. ${name}`));
    else lines.push(`   _${role.names[0]}_`);
  }
  if (service.notes) lines.push("", service.notes);
  lines.push("", "Selamat melayani 🙏");
  return lines.join("\n");
}
