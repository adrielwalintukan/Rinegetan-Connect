// frontend/tests/p6-008-servant-import.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { ADMIN, EDITOR } from "./helpers/permissions.mjs";
import { parseServantRoster, summarizeRoster } from "../src/lib/church/servant-import.mjs";

// Synthetic names only (no real congregation members).
const ROSTER = `
*PELAYAN JEMAAT CONTOH TAHUN 2031*

 *KETUA JEMAAT :*
1. Sdr. Anton Contoh
2. Sdr. Budi Contoh

 *SEKRETARIS JEMAAT :*
- Sdr. Candra Contoh
- Dina Contoh _(Wakil)_

 *Dept. Pria Advent*
- Sdr. Eko Contoh
- Sdr. Fajar Contoh _(Wakil)_

 *Dept. Pemuda Advent, Ambassador, & PCM*
* Gita Contoh
* Hadi Contoh _(Wakil)_
* Indra Contoh _(Sekretaris)_

 *Departemen Sekolah Sabat (SS) Dewasa*
- Sdr. Joko Contoh

 *Pemimpin Diakon*
- Sdr. Kamal Contoh

 *Sponsor*
* Kel. Lukman Contoh

*DIAKON*
 _Pem. Diakon : Sdr. Kamal Contoh_

1. Sdr. Anton Contoh
2. Mario Contoh

*DIAKONES*
 _Pem. Diakones : Ztr. Nina Contoh_

1. Ztr. Oki Contoh
2. Ztr. Oky Contoh

*ANGGOTA MAJELIS JEMAAT :*
 _Pdt. Pasto Contoh (Ex Officio)_

1. Sdr. Anton Contoh
2. Ztr. Nina Contoh
`;

test("sections map to categories, units and roles", () => {
  const { rows, termYearHint } = parseServantRoster(ROSTER);
  assert.equal(termYearHint, 2031);
  const by = (category, unit = "") => rows.filter((row) => row.category === category && row.unit === unit).map((row) => `${row.role}:${row.full_name}`);
  assert.deepEqual(by("pimpinan", "Ketua Jemaat"), ["Ketua:Anton Contoh", "Ketua:Budi Contoh"]);
  assert.deepEqual(by("pimpinan", "Sekretaris Jemaat"), ["Sekretaris:Candra Contoh", "Wakil:Dina Contoh"]);
  assert.deepEqual(by("departemen", "Pria Advent"), ["Pemimpin:Eko Contoh", "Wakil:Fajar Contoh"]);
  assert.deepEqual(by("departemen", "Pemuda Advent, Ambassador, & PCM"), ["Pemimpin:Gita Contoh", "Wakil:Hadi Contoh", "Sekretaris:Indra Contoh"]);
  assert.deepEqual(by("departemen", "Sekolah Sabat (SS) Dewasa"), ["Pemimpin:Joko Contoh"]);
  assert.deepEqual(by("departemen", "Sponsor"), ["Pemimpin:Lukman Contoh"]);
  assert.deepEqual(by("majelis"), ["Ex Officio:Pasto Contoh", "Anggota:Anton Contoh", "Anggota:Nina Contoh"]);
  assert.deepEqual(by("diakones"), ["Pemimpin:Nina Contoh", "Anggota:Oki Contoh", "Anggota:Oky Contoh"]);
});

test("honorifics are split off and the same leader listed twice is kept once", () => {
  const { rows } = parseServantRoster(ROSTER);
  assert.deepEqual(rows.find((row) => row.full_name === "Anton Contoh"), { category: "pimpinan", unit: "Ketua Jemaat", role: "Ketua", position: 1, full_name: "Anton Contoh", honorific: "Sdr." });
  assert.equal(rows.find((row) => row.full_name === "Lukman Contoh")?.honorific, "Kel.");
  assert.equal(rows.find((row) => row.full_name === "Gita Contoh")?.honorific, null);
  assert.equal(rows.filter((row) => row.category === "diakon" && row.role === "Pemimpin").length, 1);
  assert.deepEqual(rows.filter((row) => row.category === "diakon").map((row) => [row.role, row.position]), [["Pemimpin", 1], ["Anggota", 2], ["Anggota", 3]]);
});

test("positions follow the order within each section", () => {
  const { rows } = parseServantRoster(ROSTER);
  const dept = rows.filter((row) => row.unit === "Pemuda Advent, Ambassador, & PCM").map((row) => row.position);
  assert.deepEqual(dept, [1, 2, 3]);
});

test("unknown headings, stray lines and lines before any heading are reported, not guessed", () => {
  const { rows, issues } = parseServantRoster("- Tanpa Judul\n*Bagian Aneh*\n- Orang Aneh\nbaris biasa tanpa tanda\n*Diakon*\n- Sdr. Valid Contoh\n");
  assert.deepEqual(rows.map((row) => row.full_name), ["Valid Contoh"]);
  assert.deepEqual(issues.map((issue) => [issue.line, issue.reason.split(";")[0]]), [
    [1, "Belum ada judul bagian di atas baris ini"],
    [2, "Judul bagian tidak dikenali"],
    [3, 'Berada di bawah judul "Bagian Aneh" yang tidak dikenali'],
    [4, "Baris tidak dikenali"],
  ]);
});

test("near-identical spellings are flagged as possible typos", () => {
  const { similar } = parseServantRoster(ROSTER);
  assert.deepEqual(similar, [["Oki Contoh", "Oky Contoh"]]);
});

test("empty input and CRLF line endings are handled", () => {
  assert.deepEqual(parseServantRoster("").rows, []);
  assert.equal(parseServantRoster("*Diakon*\r\n- Sdr. Uji Contoh\r\n").rows.length, 1);
  assert.deepEqual(summarizeRoster(parseServantRoster(ROSTER).rows).find((group) => group.category === "majelis"), { category: "majelis", unit: "", count: 3 });
});

import { normalizeChurchForm } from "../src/lib/staff/content-mutations.mjs";
import { publicErrorMessage } from "../src/lib/api/errors.mjs";
import { parseImportInput, runRosterImport } from "../src/lib/church/servant-import-action.mjs";

test("church forms are trimmed and blank optional values become null", () => {
  assert.deepEqual(normalizeChurchForm({ full_name: "  Uji   Contoh ", honorific: " ", photo_asset_id: "", term_year: "2031", position: "3", role: " Anggota " }),
    { full_name: "Uji Contoh", honorific: null, photo_asset_id: null, term_year: 2031, position: 3, role: "Anggota" });
});

test("import input is validated at the trust boundary", () => {
  assert.deepEqual(parseImportInput({ termYear: 2031, text: "*Diakon*\n- Uji", dryRun: true }), { termYear: 2031, text: "*Diakon*\n- Uji", dryRun: true });
  for (const bad of [null, [], {}, { termYear: "2031", text: "x", dryRun: true }, { termYear: 1900, text: "x", dryRun: true },
    { termYear: 2031, text: "   ", dryRun: true }, { termYear: 2031, text: "x", dryRun: "ya" }, { termYear: 2031, text: "x".repeat(60_001), dryRun: true },
    { termYear: 2031, text: "x", dryRun: true, extra: 1 }]) assert.throws(() => parseImportInput(bad), /tidak valid|Tempel|panjang/, JSON.stringify(bad)?.slice(0, 60));
});

test("preview marks people that already exist and writes nothing; commit calls the RPC with the parsed rows", async () => {
  const calls = [];
  const client = {
    from: () => ({ select: () => ({ limit: async () => ({ data: [{ full_name: "anton   CONTOH" }], error: null }) }) }),
    rpc: async (name, args) => { calls.push([name, args.p_term_year, args.p_rows.length]); return { data: { people_created: 2, assignments_created: 3, assignments_skipped: 0 }, error: null }; },
  };
  const text = "*Ketua Jemaat*\n1. Sdr. Anton Contoh\n2. Sdr. Budi Contoh\n*Diakon*\n- Cici Contoh\n- zzz\n";
  const preview = await runRosterImport(client, EDITOR, { termYear: 2031, text, dryRun: true });
  assert.deepEqual(calls, [], "a preview never calls the RPC");
  assert.deepEqual(preview.people, { total: 4, existing: 1 });
  assert.deepEqual(preview.rows.map((row) => [row.full_name, row.existing]), [["Anton Contoh", true], ["Budi Contoh", false], ["Cici Contoh", false], ["zzz", false]]);
  const done = await runRosterImport(client, EDITOR, { termYear: 2031, text, dryRun: false });
  assert.deepEqual(calls, [["import_church_assignments", 2031, 4]]);
  assert.equal(done.assignments_created, 3);
});

test("import rejects non-staff roles and empty results, and database errors never reach the browser text", async () => {
  const client = { rpc: async () => ({ data: null, error: { code: "42501", message: "PRIVATE_SENTINEL" } }), from: () => ({ select: () => ({ limit: async () => ({ data: [], error: null }) }) }) };
  await assert.rejects(runRosterImport(client, ["dasbor.lihat"], { termYear: 2031, text: "*Diakon*\n- Uji Contoh", dryRun: false }), (error) => error.code === "forbidden");
  await assert.rejects(runRosterImport(client, EDITOR, { termYear: 2031, text: "tidak ada judul", dryRun: true }), /Tidak ada nama yang dikenali/);
  const failure = await runRosterImport(client, EDITOR, { termYear: 2031, text: "*Diakon*\n- Uji Contoh", dryRun: false }).catch((error) => error);
  assert.equal(failure.code, "42501");
  assert.doesNotMatch(publicErrorMessage(failure), /PRIVATE_SENTINEL/, "what reaches the browser comes from publicErrorMessage");
});

import { parseBulkStatusInput, runBulkStatus } from "../src/lib/church/servant-import-action.mjs";

test("bulk status only moves one term year from one status to another", async () => {
  assert.deepEqual(parseBulkStatusInput({ termYear: 2031, from: "draft", to: "published" }), { termYear: 2031, from: "draft", to: "published" });
  for (const bad of [null, {}, { termYear: 2031, from: "draft", to: "draft" }, { termYear: 2031, from: "draft", to: "x" }, { termYear: 31, from: "draft", to: "published" },
    { termYear: 2031, from: "draft", to: "published", all: true }]) assert.throws(() => parseBulkStatusInput(bad), /tidak valid/);
  const seen = [];
  const chain = { eq(column, value) { seen.push([column, value]); return chain; }, select: async () => ({ data: [{ id: "1" }, { id: "2" }], error: null }) };
  const client = { from: (table) => { seen.push(table); return { update: (values) => { seen.push(values); return chain; } }; } };
  assert.deepEqual(await runBulkStatus(client, EDITOR, { termYear: 2031, from: "draft", to: "published" }), { changed: 2 });
  assert.deepEqual(seen, ["church_assignments", { status: "published" }, ["term_year", 2031], ["status", "draft"]]);
  await assert.rejects(runBulkStatus(client, ["dasbor.lihat"], { termYear: 2031, from: "draft", to: "published" }), (error) => error.code === "forbidden");
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";

const nothing = () => null;
const loadManager = () => tsxLoader({
  "next/navigation": { useRouter: () => ({ refresh() {} }) },
  "./ServantDialog": { ServantDialog: nothing }, "./ServantImportDialog": { ServantImportDialog: nothing }, "./DeleteConfirmationDialog": { DeleteConfirmationDialog: nothing },
})("src/components/staff/ServantManager.tsx").ServantManager;
const people = [{ id: "p1", full_name: "Anton Contoh", honorific: "Sdr.", photo_asset_id: null }, { id: "p2", full_name: "Budi Contoh", honorific: null, photo_asset_id: "a1" }];
const assignments = [
  { id: "x1", term_year: 2031, person_id: "p1", category: "pimpinan", unit: "Ketua Jemaat", role: "Ketua", position: 1, status: "draft" },
  { id: "x2", term_year: 2031, person_id: "p2", category: "majelis", unit: "", role: "Anggota", position: 1, status: "published" },
  { id: "x3", term_year: 2030, person_id: "p2", category: "majelis", unit: "", role: "Anggota", position: 1, status: "archived" },
];
const render = (props) => renderToStaticMarkup(React.createElement(loadManager(), { people, assignments, photos: [], permissions: EDITOR, onNotification() {}, ...props }));

test("manager lists the newest term year grouped by category, with initials, photo marker and draft notice", () => {
  const html = render();
  assert.match(html, /Pimpinan Jemaat · Ketua Jemaat/);
  assert.match(html, /Majelis Jemaat/);
  assert.match(html, /Sdr\. Anton Contoh/);
  assert.match(html, />AC<\/span>/);
  assert.match(html, /foto/);
  assert.match(html, /<strong>1<\/strong> penugasan periode 2031 masih Draft/);
  assert.doesNotMatch(html, /periode 2030 masih/, "other term years stay out of the list");
  assert.match(html, /Periode 2030/, "older years are selectable");
});

test("only Admin gets the delete button; empty and error states are explicit", () => {
  assert.doesNotMatch(render(), /aria-label="Hapus /);
  assert.match(render({ permissions: ADMIN }), /aria-label="Hapus Sdr\. Anton Contoh"/);
  assert.match(render({ people: [], assignments: [] }), /Belum ada pelayan jemaat\. Gunakan Impor dari teks/);
  const failed = render({ people: [], assignments: [], error: "Daftar pelayan jemaat gagal dimuat." });
  assert.match(failed, /role="alert"[^>]*>Daftar pelayan jemaat gagal dimuat\./);
});

test("a Pendeta heading becomes its own category with the role Pendeta", () => {
  for (const heading of ["*PENDETA JEMAAT :*", "*Pendeta*", "*Pendeta yang melayani jemaat*"]) {
    const { rows, issues } = parseServantRoster(`${heading}\n1. Pdt. Pertama Contoh\n2. Pdt. Kedua Contoh\n`);
    assert.deepEqual(issues, [], heading);
    assert.deepEqual(rows.map((row) => [row.category, row.unit, row.role, row.honorific, row.full_name]), [
      ["pendeta", "", "Pendeta", "Pdt.", "Pertama Contoh"], ["pendeta", "", "Pendeta", "Pdt.", "Kedua Contoh"],
    ], heading);
  }
});
