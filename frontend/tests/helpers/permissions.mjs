// Permission lists that match the database presets (supabase/migrations/20261209000000_p7_001_rbac_foundation.sql).
export const EDITOR = [
  "dasbor.lihat", "dasbor.statistik", "konten.lihat", "konten.kelola", "ibadah.lihat", "ibadah.kelola",
  "pelajaran.lihat", "pelajaran.kelola", "media.lihat", "media.kelola", "jemaat.lihat", "jemaat.kelola", "notifikasi.kelola",
];
export const ADMIN = [
  ...EDITOR, "konten.hapus", "ibadah.hapus", "pelajaran.hapus", "pelajaran.setujui_impor", "media.hapus", "jemaat.hapus",
  "pastoral.doa", "pastoral.kunjungan", "pastoral.minat", "pastoral.bersihkan", "audit.lihat", "staf.kelola", "hak_akses.kelola",
];
export const PASTORAL = ["dasbor.lihat", "pastoral.doa", "pastoral.kunjungan", "pastoral.minat", "jemaat.lihat"];
/** The list my_permissions() returns for a role in the fake clients: empty for an unknown or missing role. */
export const permissionsFor = (role) => ({ admin: ADMIN, editor: EDITOR, pastoral: PASTORAL })[role] ?? [];
