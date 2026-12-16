// Which lesson and day of the current quarter fall on a given date, for the Sekolah Sabat hub's day rail.
// Adventech quarters start on a Sabbath and run one lesson per week (days 01-07, Sabtu to Jumat).

const DAY = 24 * 60 * 60 * 1000;
const NAMES = ["Sab", "Min", "Sen", "Sel", "Rab", "Kam", "Jum"];

const parse = (text) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text || "");
  return match ? Date.UTC(+match[3], +match[2] - 1, +match[1]) : NaN;
};

/**
 * @param {string | undefined} period "dd/mm/yyyy–dd/mm/yyyy" from the catalog
 * @param {{ id: string, title: string, position?: number }[]} lessons in quarter order
 * @param {string} today "yyyy-mm-dd" in WITA
 * @returns {{ lesson: { id: string, title: string, position?: number }, number: number, today: number,
 *   days: { id: string, name: string, date: number }[] } | null} null outside the quarter or on bad input
 */
export function currentSabbathWeek(period, lessons, today) {
  const [from, to] = String(period || "").split("–").map(parse);
  const now = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isFinite(now) || now < from || now > to) return null;
  const week = Math.floor((now - from) / (7 * DAY));
  const lesson = lessons?.[week];
  if (!lesson) return null;
  const start = from + week * 7 * DAY;
  return {
    lesson,
    number: week + 1,
    today: Math.round((now - start) / DAY),
    days: NAMES.map((name, i) => ({ id: String(i + 1).padStart(2, "0"), name, date: new Date(start + i * DAY).getUTCDate() })),
  };
}
