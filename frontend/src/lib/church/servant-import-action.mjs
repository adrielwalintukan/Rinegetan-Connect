// frontend/src/lib/church/servant-import-action.mjs
// Preview and commit of a pasted roster. The text is parsed here (one parser, server side); the client only shows it.
import { UserFacingError } from "../api/errors.mjs";
import { assertCanMutateStatus } from "../staff/content-mutations.mjs";
import { MAX_IMPORT_CHARS, MAX_IMPORT_ROWS, parseServantRoster, summarizeRoster } from "./servant-import.mjs";

const bad = (message = "Data impor tidak valid.") => new UserFacingError(message);
const key = (name) => String(name).replace(/\s+/g, " ").trim().toLowerCase();

/** @param {unknown} input @returns {{ termYear: number, text: string, dryRun: boolean }} */
export function parseImportInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw bad();
  const value = /** @type {Record<string, unknown>} */ (input);
  if (Object.keys(value).some((name) => !["termYear", "text", "dryRun"].includes(name))) throw bad();
  const { termYear, text, dryRun } = value;
  if (typeof termYear !== "number" || !Number.isInteger(termYear) || termYear < 2000 || termYear > 2100) throw bad("Periode (tahun) tidak valid.");
  if (typeof text !== "string" || !text.trim()) throw bad("Tempel teks daftar pelayan dulu.");
  if (text.length > MAX_IMPORT_CHARS) throw bad("Teks terlalu panjang. Pecah menjadi beberapa impor.");
  if (typeof dryRun !== "boolean") throw bad();
  return { termYear, text, dryRun };
}

/**
 * dryRun: parse and annotate only, no writes. Otherwise one RPC call that creates people and draft assignments atomically.
 * @param {any} client session client (RLS decides who may write) @param {string[]} permissions
 * @param {{ termYear: number, text: string, dryRun: boolean }} input
 */
export async function runRosterImport(client, permissions, { termYear, text, dryRun }) {
  assertCanMutateStatus(permissions, "church_people");
  const parsed = parseServantRoster(text);
  if (parsed.rows.length === 0) throw bad("Tidak ada nama yang dikenali. Periksa format: judul bagian dengan *tanda bintang*, lalu satu nama per baris.");
  if (parsed.rows.length > MAX_IMPORT_ROWS) throw bad(`Terlalu banyak baris (${parsed.rows.length}); maksimal ${MAX_IMPORT_ROWS} per impor.`);

  if (dryRun) {
    const { data, error } = await client.from("church_people").select("full_name").limit(5000);
    if (error) throw error;
    const known = new Set((data ?? []).map((row) => key(row.full_name)));
    const names = [...new Set(parsed.rows.map((row) => key(row.full_name)))];
    return {
      dryRun: true,
      termYear,
      termYearHint: parsed.termYearHint,
      rows: parsed.rows.map((row) => ({ ...row, existing: known.has(key(row.full_name)) })),
      issues: parsed.issues,
      similar: parsed.similar,
      summary: summarizeRoster(parsed.rows),
      people: { total: names.length, existing: names.filter((name) => known.has(name)).length },
    };
  }

  const { data, error } = await client.rpc("import_church_assignments", { p_term_year: termYear, p_rows: parsed.rows });
  if (error) throw error;
  return { dryRun: false, termYear, ...data, skippedLines: parsed.issues.length };
}

const STATUSES = ["draft", "published", "archived"];

/** @param {unknown} input @returns {{ termYear: number, from: string, to: string }} */
export function parseBulkStatusInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw bad();
  const value = /** @type {Record<string, unknown>} */ (input);
  if (Object.keys(value).some((name) => !["termYear", "from", "to"].includes(name))) throw bad();
  const { termYear, from, to } = value;
  if (typeof termYear !== "number" || !Number.isInteger(termYear) || termYear < 2000 || termYear > 2100) throw bad("Periode (tahun) tidak valid.");
  if (typeof from !== "string" || typeof to !== "string" || !STATUSES.includes(from) || !STATUSES.includes(to) || from === to) throw bad("Status tidak valid.");
  return { termYear, from, to };
}

/** Changes the status of every assignment of one term year that has status `from`; RLS limits it to jemaat.kelola. */
export async function runBulkStatus(client, permissions, { termYear, from, to }) {
  assertCanMutateStatus(permissions, "church_assignments");
  const { data, error } = await client.from("church_assignments").update({ status: to }).eq("term_year", termYear).eq("status", from).select("id");
  if (error) throw error;
  return { changed: (data ?? []).length };
}
