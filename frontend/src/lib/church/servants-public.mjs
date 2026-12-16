// frontend/src/lib/church/servants-public.mjs
// Shapes published church_assignments rows for the public Pelayan Jemaat pages. Pure; no database access.

const ROLE_ORDER = ["Pendeta", "Ex Officio", "Pemimpin", "Ketua", "Sekretaris", "Bendahara", "Wakil"];
const PIMPINAN_ORDER = ["Ketua Jemaat", "Sekretaris Jemaat", "Bendahara Jemaat"];

const collator = new Intl.Collator("id");
const roleRank = (role) => {
  const index = ROLE_ORDER.indexOf(role);
  return index === -1 ? ROLE_ORDER.length : index;
};

/** "Rio Contoh" -> "RC". @param {string} name */
export function initialsOf(name) {
  return String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}

/** "Sdr. Rio Contoh" for display; the honorific is kept apart in the database. */
export function displayName(entry) {
  return entry.honorific ? `${entry.honorific} ${entry.name}` : entry.name;
}

/**
 * The newest term year that has published rows, and those rows.
 * @template {{ term_year: number }} T
 * @param {T[]} rows @returns {{ termYear: number | null, rows: T[] }}
 */
export function latestTerm(rows) {
  const termYear = rows.reduce((max, row) => (row.term_year > max ? row.term_year : max), 0) || null;
  return { termYear, rows: termYear ? rows.filter((row) => row.term_year === termYear) : [] };
}

/**
 * Groups one category into units (pimpinan roles or departments; one unnamed group otherwise), leaders first.
 * Departments are alphabetical because the database stores no order between units.
 * @param {{ category: string, unit: string, role: string, position: number, name: string }[]} entries
 * @param {string} category
 */
export function groupCategory(entries, category) {
  const byUnit = new Map();
  for (const entry of entries) {
    if (entry.category !== category) continue;
    byUnit.set(entry.unit, [...(byUnit.get(entry.unit) ?? []), entry]);
  }
  const rank = (unit) => {
    const index = PIMPINAN_ORDER.indexOf(unit);
    return index === -1 ? PIMPINAN_ORDER.length : index;
  };
  return [...byUnit.entries()]
    .map(([unit, people]) => ({
      unit,
      people: [...people].sort((a, b) => roleRank(a.role) - roleRank(b.role) || a.position - b.position || collator.compare(a.name, b.name)),
    }))
    .sort((a, b) => (category === "pimpinan" ? rank(a.unit) - rank(b.unit) : 0) || collator.compare(a.unit, b.unit));
}

/**
 * Entries whose name, honorific, role or unit contains every word of the query (case-insensitive), deduplicated
 * per person and group. An empty query returns [].
 * @template {{ name: string, honorific: string | null, role: string, unit: string, category: string }} T
 * @param {T[]} entries @param {string} query @returns {T[]}
 */
export function searchServants(entries, query) {
  const words = String(query).toLocaleLowerCase("id").split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const seen = new Set();
  return entries.filter((entry) => {
    const text = [entry.honorific, entry.name, entry.role, entry.unit].filter(Boolean).join(" ").toLocaleLowerCase("id");
    const key = `${entry.category}|${entry.honorific}|${entry.name}|${entry.role}|${entry.unit}`;
    if (!words.every((word) => text.includes(word)) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
