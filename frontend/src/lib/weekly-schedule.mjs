// frontend/src/lib/weekly-schedule.mjs
// "Jadwal ibadah mingguan" rows, shared by the home Sabbath card and the Sekolah Sabat page.

const DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabat (Sabtu)"];

/** @param {any[]} schedules published rows from getPublishedSchedules @returns {{ day: string, name: string, time: string }[]} */
export function weeklyRows(schedules) {
  return schedules.map((s) => ({
    day: s.day || (s.day_of_week !== undefined ? DAYS_ID[s.day_of_week] : "Sabat (Sabtu)"),
    name: s.name || s.title,
    time: s.time || (s.start_time ? `${s.start_time.slice(0, 5)} WITA` : "08.45 WITA"),
  }));
}

/**
 * The Sabbath time shown in the hero rail, the menu and the footer: the published Saturday "Sekolah Sabat" row,
 * else the earliest Saturday row, else the verified fixed time.
 * @param {any[] | undefined} schedules published rows from getPublishedSchedules
 * @returns {{ name: string, time: string }}
 */
export function sabbathTime(schedules) {
  const saturday = (schedules || []).filter((s) => s.day_of_week === 6 && s.start_time).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const row = saturday.find((s) => /sekolah\s+sabat/i.test(s.name || "")) || saturday[0];
  return row ? { name: row.name, time: `${row.start_time.slice(0, 5).replace(":", ".")} WITA` } : { name: "Sekolah Sabat", time: "08.45 WITA" };
}
