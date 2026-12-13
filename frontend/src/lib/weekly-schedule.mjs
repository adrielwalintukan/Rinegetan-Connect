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
