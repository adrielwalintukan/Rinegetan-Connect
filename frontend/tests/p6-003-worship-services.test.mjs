// frontend/tests/p6-003-worship-services.test.mjs
// Synthetic names only ("Kel. Contoh", "Pdt. Contoh", "Nama A") — never real congregation members.
import assert from "node:assert/strict";
import test from "node:test";
import {
  SERVICE_TYPES, duplicateForNextWeek, filledRoles, formatServiceDate, formatTimeRange, lastStartTime, leadRoles,
  normalizeWorshipForm, possibleDuplicates, templateRoles, upcomingServices, whatsappText,
} from "../src/lib/worship/services.mjs";

const sabat = {
  id: "s1", service_type: "sabat", service_date: "2026-12-05", start_time: "09:00:00", end_time: null,
  location: "Gereja GMAHK Rinegetan", host_family: null, notes: null, status: "published",
  roles: [
    { section: "Acara Rumah Tangga", role: "Keluarga", names: ["Kel. Contoh"] },
    { section: "Acara Khotbah", role: "Khotbah", names: ["Pdt. Contoh"] },
    { section: "Acara Khotbah", role: "Doa Syafaat", names: [] },
    { section: "Pelayanan Persembahan", role: "Petugas Persembahan", names: ["Nama A", "Nama B"] },
  ],
};
const bwa = {
  id: "b1", service_type: "bwa", service_date: "2026-12-07", start_time: "19:00", end_time: null,
  location: "Rumah Kel. Contoh Dua", host_family: "Kel. Contoh", notes: null, status: "published", roles: [],
};

test("the seven confirmed service types each have a template", () => {
  assert.deepEqual(SERVICE_TYPES.map((entry) => entry.type),
    ["sabat", "pemuda_advent", "rabu_malam", "dorkas_rumah_tangga", "adventist_pria", "bwa", "kelompok_kecil"]);
  const roles = templateRoles("sabat").map((entry) => entry.role);
  for (const role of ["Keluarga", "Khotbah", "Pembawa Acara", "Doa Syafaat", "Doa Penatalayanan", "Ayat Tema", "Bacaan Penatalayanan", "Ayat Bersahutan", "Petugas Persembahan"]) {
    assert.ok(roles.includes(role), role);
  }
  assert.deepEqual(templateRoles("rabu_malam").map((entry) => entry.role), ["Pembawa Acara", "Doa Buka", "Lagu Pujian", "Pembawa Renungan"]);
  assert.ok(templateRoles("bwa").every((entry) => entry.names.length === 0));
});

test("weekday comes from the date, Saturday reads Sabat", () => {
  assert.equal(formatServiceDate("2026-11-28"), "Sabat, 28 November 2026");
  assert.equal(formatServiceDate("2026-11-30"), "Senin, 30 November 2026");
  assert.equal(formatServiceDate("2026-11-27"), "Jumat, 27 November 2026");
  assert.equal(formatTimeRange({ start_time: "19:00:00", end_time: "20:30:00" }), "19.00–20.30 WITA");
});

test("form normalisation trims, drops blank names and unlabeled rows, keeps empty roles", () => {
  const out = normalizeWorshipForm({
    service_type: " bwa ", service_date: "2026-12-07", start_time: "19:00", end_time: "", location: " Rumah Kel. Contoh ",
    host_family: "  ", notes: "", roles: [{ role: " Doa Buka ", names: [" Nama A ", "", "  "] }, { role: "  ", names: ["x"] }, { section: " ", role: "MC", names: [] }],
  });
  assert.equal(out.service_type, "bwa");
  assert.equal(out.location, "Rumah Kel. Contoh");
  assert.equal(out.end_time, null);
  assert.equal(out.host_family, null);
  assert.equal(out.status, "draft");
  assert.deepEqual(out.roles, [{ role: "Doa Buka", names: ["Nama A"] }, { role: "MC", names: [] }]);
});

test("duplicate moves one week ahead as a draft with names cleared", () => {
  const next = duplicateForNextWeek({ ...sabat, service_date: "2026-12-26" });
  assert.equal(next.service_date, "2027-01-02");
  assert.equal(next.status, "draft");
  assert.equal(next.start_time, "09:00");
  assert.equal(next.roles.length, 4);
  assert.ok(next.roles.every((role) => role.names.length === 0));
  assert.equal(sabat.roles[0].names.length, 1, "source is not mutated");
});

test("public helpers: filled roles, lead people, upcoming window, latest time, duplicates", () => {
  assert.deepEqual(filledRoles(sabat).map((role) => role.role), ["Keluarga", "Khotbah", "Petugas Persembahan"]);
  assert.deepEqual(leadRoles(sabat).map((role) => role.role), ["Khotbah"]);
  const draft = { ...sabat, id: "d", status: "draft" };
  const past = { ...sabat, id: "p", service_date: "2026-11-28" };
  const far = { ...sabat, id: "f", service_date: "2026-12-20" };
  assert.deepEqual(upcomingServices([far, bwa, past, draft, sabat], "2026-12-01").map((s) => s.id), ["s1", "b1"]);
  assert.equal(lastStartTime([sabat, { ...sabat, service_date: "2026-12-12", start_time: "08:30:00" }], "sabat"), "08:30");
  assert.equal(lastStartTime([sabat], "bwa"), "");
  assert.deepEqual([...possibleDuplicates([sabat, { ...sabat, id: "s2", start_time: "09:00" }, bwa])].sort(), ["s1", "s2"]);
});

test("WhatsApp text follows the church format and skips empty roles", () => {
  const sabatText = whatsappText(sabat);
  assert.match(sabatText, /^📢 \*Jadwal Pelayanan Ibadah Sabat\*\n_Sabat, 5 Desember 2026_\n_Jam 09\.00 WITA_/);
  assert.match(sabatText, /\*ACARA KHOTBAH:\*\n\*Khotbah:\*\n {3}_Pdt\. Contoh_/);
  assert.match(sabatText, /\*Petugas Persembahan:\*\n1\. Nama A\n2\. Nama B/);
  assert.doesNotMatch(sabatText, /Doa Syafaat/);
  const bwaText = whatsappText(bwa);
  assert.match(bwaText, /^📢 \*INFO BWA:\*\n\n_Senin, 7 Desember 2026_\n_Jam 19\.00 WITA_\natas nama \*Kel\. Contoh\*\ndi \*Rumah Kel\. Contoh Dua\*/);
});
