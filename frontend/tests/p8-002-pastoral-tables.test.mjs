import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";

const load = tsxLoader({ "next/navigation": { useRouter: () => ({ refresh() {} }) } });
const base = (id, name) => ({ id, name, contact: "0800000000" + id, status: "new", created_at: "2026-12-01T02:00:00Z", handled_at: null });
const long = "Teks panjang fiktif. ".repeat(30);

const cases = [
  ["Doa", "PrayerRequestManager", "PastoralManagers", "rows", [
    { ...base("1", "Tamu Satu"), request: long, wants_contact: true }, { ...base("2", "Tamu Dua"), request: "Singkat", wants_contact: false }],
    ["Nama", "Kontak", "Permohonan", "Masuk", "Status", "Aksi"], "Belum ada permohonan doa."],
  ["Kunjungan", "VisitManager", "PastoralManagers", "rows", [
    { ...base("1", "Tamu Satu"), visit_date: "2026-12-20", party_size: 3, message: long }, { ...base("2", "Tamu Dua"), visit_date: null, party_size: null, message: "" }],
    ["Nama", "Kontak", "Rencana kunjungan", "Pesan", "Masuk", "Status", "Aksi"], "Belum ada data kunjungan."],
  ["Minat Belajar", "StudyInterestManager", "StudyInterestManager", "leads", [
    { ...base("1", "Tamu Satu"), message: long }, { ...base("2", "Tamu Dua"), message: "Halo" }],
    ["Nama", "Kontak", "Pesan", "Masuk", "Status", "Aksi"], "Belum ada minat belajar."],
];

for (const [label, exportName, file, prop, rows, headers, emptyText] of cases) {
  const render = (r) => renderToStaticMarkup(React.createElement(load(`src/components/staff/${file}.tsx`)[exportName], { [prop]: r }));
  test(`${label}: table with headers, status select, Detail button, no inner h2`, () => {
    const markup = render(rows);
    assert.match(markup, /<table/);
    assert.doesNotMatch(markup, /<h2/);
    assert.match(markup, /Hanya Admin yang dapat melihat data ini/);
    for (const h of headers) assert.ok(markup.includes(`>${h}</th>`), h);
    assert.equal((markup.match(/<select/g) || []).length, 2);
    assert.equal((markup.match(/>Detail<\/button>/g) || []).length, 2);
    assert.match(markup, /line-clamp-2/);
  });
  test(`${label}: empty state`, () => assert.ok(render([]).includes(emptyText)));
}

test("Doa: wants_contact is flagged", () => {
  const { PrayerRequestManager } = load("src/components/staff/PastoralManagers.tsx");
  const markup = renderToStaticMarkup(React.createElement(PrayerRequestManager, { rows: cases[0][4] }));
  assert.equal((markup.match(/Ingin dihubungi/g) || []).length, 1);
  assert.match(markup, /Tamu Satu<\/span><span[^>]*>Ingin dihubungi<\/span>/);
});
