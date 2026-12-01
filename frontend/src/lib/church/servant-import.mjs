// frontend/src/lib/church/servant-import.mjs
// Turns a pasted WhatsApp-style roster into rows for public.import_church_assignments. Pure; no database access.
// Format: "*Heading :*" opens a section, then "- Name", "* Name" or "1. Name" lines; "_(Wakil)_" after a name sets the role.

export const MAX_IMPORT_ROWS = 400;
export const MAX_IMPORT_CHARS = 60_000;

const HONORIFICS = ["Sdr", "Ztr", "Kel", "MG", "Pdt", "Ps", "Dr", "Ibu", "Bpk"];
const HONORIFIC_RE = new RegExp(`^(${HONORIFICS.join("|")})\\.?\\s+`, "i");

const norm = (value) => String(value ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
const clean = (line) => norm(line.replace(/[_*~]/g, " ").replace(/[‎‏‪-‮]/g, ""));

/** "Sdr. Rio Contoh" -> { honorific: "Sdr.", name: "Rio Contoh" }. */
function splitHonorific(text) {
  const match = HONORIFIC_RE.exec(text);
  if (!match) return { honorific: null, name: text };
  const word = match[1];
  const canonical = word.length <= 2 && word === word.toUpperCase() ? word : word[0].toUpperCase() + word.slice(1).toLowerCase();
  return { honorific: `${canonical}.`, name: text.slice(match[0].length).trim() };
}

/** Section a heading opens, or null when it is not a known heading. */
function sectionFor(heading) {
  const text = norm(heading.replace(/:\s*$/, "")).replace(/\s*:\s*$/, "");
  const lower = text.toLowerCase();
  if (/^pendeta( jemaat| yang melayani jemaat)?$/.test(lower)) return { category: "pendeta", unit: "", role: "Pendeta" };
  if (lower === "ketua jemaat") return { category: "pimpinan", unit: "Ketua Jemaat", role: "Ketua" };
  if (lower === "sekretaris jemaat") return { category: "pimpinan", unit: "Sekretaris Jemaat", role: "Sekretaris" };
  if (lower === "bendahara jemaat") return { category: "pimpinan", unit: "Bendahara Jemaat", role: "Bendahara" };
  if (/^(anggota )?majelis( jemaat)?$/.test(lower)) return { category: "majelis", unit: "", role: "Anggota" };
  if (lower === "diakon") return { category: "diakon", unit: "", role: "Anggota" };
  if (lower === "diakones") return { category: "diakones", unit: "", role: "Anggota" };
  if (lower === "pemimpin diakon") return { category: "diakon", unit: "", role: "Pemimpin" };
  if (lower === "pemimpin diakones") return { category: "diakones", unit: "", role: "Pemimpin" };
  const dept = /^(?:dept\.?|departemen)\s+(.+)$/i.exec(text);
  if (dept) return { category: "departemen", unit: norm(dept[1]), role: "Anggota", leaderFirst: true };
  if (/^(ketua pembangunan|sponsor|kostor)$/.test(lower)) return { category: "departemen", unit: text, role: "Anggota", leaderFirst: true };
  return null;
}

const BULLET_RE = /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/;
const LEADER_RE = /^\s*_?\s*pem(?:impin)?\.?\s+(diakones|diakon)\s*:\s*(.+?)\s*_?\s*$/i;
const EX_OFFICIO_RE = /^\s*_?\s*(.+?)\s*\(\s*ex\s*officio\s*\)\s*_?\s*$/i;
const QUALIFIER_RE = /\s*\(\s*([^)]+?)\s*\)\s*$/;

const key = (name) => norm(name).toLowerCase();

/** Edit distance, capped: only "is it 1 or 2 away" matters for spotting typos. */
function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const saved = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = saved;
    }
  }
  return row[b.length];
}

/**
 * @param {string} text
 * @returns {{
 *   rows: { category: string, unit: string, role: string, position: number, full_name: string, honorific: string | null }[],
 *   issues: { line: number, text: string, reason: string }[],
 *   termYearHint: number | null,
 *   similar: [string, string][],
 * }}
 */
export function parseServantRoster(text) {
  const rows = [];
  const issues = [];
  const seen = new Set();
  const counters = new Map();
  let termYearHint = null;
  let section = null;
  let sectionHasLeader = false;
  let unknownTitle = null;

  const add = (target, name, role, position) => {
    const { honorific, name: full } = splitHonorific(norm(name));
    if (!full || full.length > 120) return false;
    const id = [target.category, target.unit, role, key(full)].join("|");
    if (seen.has(id)) return true;
    seen.add(id);
    const sectionKey = `${target.category}|${target.unit}`;
    const next = position ?? (counters.get(sectionKey) ?? 0) + 1;
    counters.set(sectionKey, Math.max(counters.get(sectionKey) ?? 0, next));
    rows.push({ category: target.category, unit: target.unit, role, position: next, full_name: full, honorific });
    return true;
  };

  String(text ?? "").split(/\r?\n/).forEach((raw, index) => {
    const lineNumber = index + 1;
    const line = raw.replace(/[‎‏]/g, "");
    if (!line.trim()) return;

    const heading = /^\s*\*([^*]+)\*\s*$/.exec(line);
    if (heading) {
      const title = norm(heading[1]);
      const year = /pelayan\s+jemaat.*?(\d{4})/i.exec(title);
      if (year) {
        termYearHint = Number(year[1]);
        section = null;
        return;
      }
      section = sectionFor(title);
      sectionHasLeader = false;
      unknownTitle = section ? null : title;
      if (!section) issues.push({ line: lineNumber, text: clean(line), reason: "Judul bagian tidak dikenali; barisnya dilewati." });
      return;
    }

    const leader = LEADER_RE.exec(line);
    if (leader) {
      const category = leader[1].toLowerCase() === "diakones" ? "diakones" : "diakon";
      add({ category, unit: "" }, clean(leader[2]), "Pemimpin");
      return;
    }

    if (section?.category === "majelis") {
      const pastor = EX_OFFICIO_RE.exec(line);
      if (pastor) {
        add(section, clean(pastor[1]), "Ex Officio");
        return;
      }
    }

    const bullet = BULLET_RE.exec(line);
    if (!bullet) {
      issues.push({ line: lineNumber, text: clean(line), reason: "Baris tidak dikenali; dilewati." });
      return;
    }
    if (!section) {
      const reason = unknownTitle ? `Berada di bawah judul "${unknownTitle}" yang tidak dikenali; dilewati.` : "Belum ada judul bagian di atas baris ini; dilewati.";
      issues.push({ line: lineNumber, text: clean(line), reason });
      return;
    }

    let content = clean(bullet[1]);
    let qualifier = null;
    const q = QUALIFIER_RE.exec(content);
    if (q) {
      qualifier = norm(q[1]);
      content = content.slice(0, q.index).trim();
    }
    const label = (value) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
    let role;
    if (qualifier) role = label(qualifier);
    else if (section.leaderFirst && !sectionHasLeader) role = "Pemimpin";
    else role = section.role;
    if (section.leaderFirst && !qualifier) sectionHasLeader = true;
    if (!add(section, content, role)) issues.push({ line: lineNumber, text: clean(line), reason: "Nama kosong atau terlalu panjang; dilewati." });
  });

  if (rows.length > MAX_IMPORT_ROWS) {
    issues.push({ line: 0, text: "", reason: `Terlalu banyak baris (${rows.length}); maksimal ${MAX_IMPORT_ROWS} per impor.` });
  }

  // Likely typos: two different spellings that are one or two edits apart become two people.
  const names = [...new Map(rows.map((row) => [key(row.full_name), row.full_name])).values()];
  const similar = [];
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const d = distance(key(names[i]), key(names[j]));
      if (d >= 1 && d <= 2 && names[i].split(" ")[0].toLowerCase()[0] === names[j].split(" ")[0].toLowerCase()[0]) {
        similar.push([names[i], names[j]]);
      }
    }
  }
  return { rows, issues, termYearHint, similar };
}

/** Counts per category and unit, for the preview. @param {{ category: string, unit: string }[]} rows */
export function summarizeRoster(rows) {
  const groups = new Map();
  for (const row of rows) {
    const id = `${row.category}|${row.unit}`;
    groups.set(id, { category: row.category, unit: row.unit, count: (groups.get(id)?.count ?? 0) + 1 });
  }
  return [...groups.values()];
}
