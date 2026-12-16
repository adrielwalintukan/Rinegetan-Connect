import { UserFacingError } from "../api/errors.mjs";

// Portal Staff rights ('modul.aksi'). The database decides (RLS + private.has_permission); these maps only decide
// what the server checks first and what the Portal Staff shows. Codes match public.permissions.

/** @param {string[] | null | undefined} permissions @param {string} code */
export function can(permissions, code) {
  return Array.isArray(permissions) && permissions.includes(code);
}

/** Module of each content entity handled by the shared save/status/delete routes. */
export const ENTITY_MODULE = {
  announcements: "konten",
  events: "konten",
  schedules: "ibadah",
  worship_services: "ibadah",
  media_assets: "media",
  church_people: "jemaat",
  church_assignments: "jemaat",
};

/** Right needed to open each Portal Staff tab. */
export const TAB_PERMISSION = {
  dashboard: "dasbor.lihat",
  announcements: "konten.lihat",
  events: "konten.lihat",
  schedules: "ibadah.lihat",
  worship: "ibadah.lihat",
  servants: "jemaat.lihat",
  courses: "pelajaran.lihat",
  media: "media.lihat",
  banners: "media.lihat",
  push: "notifikasi.kelola",
  interest: "pastoral.minat",
  prayer: "pastoral.doa",
  visit: "pastoral.kunjungan",
  audit: "audit.lihat",
  staff: "staf.kelola",
  akses: "hak_akses.kelola",
  // Superadmin only: only the admin role holds hak_akses.kelola, so no new code is needed.
  whatsapp: "hak_akses.kelola",
};

/** Throws an error with code "forbidden" unless the right is held. @param {string[]} permissions @param {string} code */
export function assertCan(permissions, code, message = "Peran Anda tidak memiliki hak untuk tindakan ini.") {
  if (!can(permissions, code)) {
    const error = new UserFacingError(message);
    /** @type {any} */ (error).code = "forbidden";
    throw error;
  }
}
