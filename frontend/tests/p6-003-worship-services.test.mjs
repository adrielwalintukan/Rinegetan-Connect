// frontend/tests/p6-003-worship-services.test.mjs
// Synthetic names only ("Kel. Contoh", "Pdt. Contoh", "Nama A") — never real congregation members.
import assert from "node:assert/strict";
import test from "node:test";
import { ADMIN, EDITOR } from "./helpers/permissions.mjs";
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
  assert.equal(duplicateForNextWeek({ ...sabat, auto_reminder: true }).auto_reminder, true);
  assert.equal(duplicateForNextWeek(sabat).auto_reminder, false);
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

test("staff list and form render the roster safely for each role", async () => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  const load = tsxLoader({
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "@/components/ui/modal": { Modal: ({ children }) => React.createElement("div", { role: "dialog" }, children), MODAL_BACKDROP: "" },
  });
  const html = (path, name, props) => renderToStaticMarkup(React.createElement(load(path)[name], props));
  const future = { ...sabat, service_date: "2099-01-03", roles: [...sabat.roles, { role: "<script>x</script>", names: ["<b>Nama</b>"] }] };
  const list = (role) => html("src/components/staff/WorshipServiceManager.tsx", "WorshipServiceManager",
    { initialServices: [future, { ...future, id: "s2" }], permissions: role === "admin" ? ADMIN : EDITOR, onNotification() {} });
  const admin = list("admin");
  for (const text of ["Salin teks WhatsApp", "Duplikat ke minggu berikut", "Kemungkinan ganda", "Sabat, 3 Januari 2099", "4 peran terisi · 1 belum terisi", 'aria-label="Hapus jadwal permanen"']) {
    assert.ok(admin.includes(text), text);
  }
  assert.doesNotMatch(admin, /<script>|<b>Nama/);
  assert.doesNotMatch(list("editor"), /Hapus jadwal permanen/);

  const form = (initialData) => html("src/components/staff/WorshipServiceDialog.tsx", "WorshipServiceDialog",
    { isOpen: true, initialData, defaultTimes: { sabat: "09:00" }, isSaving: false, onClose() {}, async onSave() {} });
  const fresh = form(null);
  for (const text of ["Jenis ibadah", "Acara Khotbah", "Pelayanan Persembahan", "Doa Penatalayanan", "Tambah petugas lain", "Tampilkan di situs?", 'value="09:00"']) {
    assert.ok(fresh.includes(text), text);
  }
  const home = form({ ...bwa, roles: [] });
  assert.match(home, /Di rumah/);
  assert.match(home, /Senin, 7 Desember 2026/);
});

test("public section folds long rosters, hides empty roles and renders nothing without data", async () => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  const { WorshipScheduleSection } = tsxLoader({})("src/components/sections/WorshipScheduleSection.tsx");
  const html = (services) => renderToStaticMarkup(React.createElement(WorshipScheduleSection, { services }));
  assert.equal(html([]), "");
  const markup = html([sabat, bwa]);
  assert.match(markup, /Jadwal Pelayanan Ibadah/);
  assert.match(markup, /<dt[^>]*>Khotbah<\/dt><dd[^>]*>Pdt\. Contoh<\/dd>/);
  assert.match(markup, /<details[^>]*>[\s\S]*Petugas lainnya \(2\)/, "the preacher shown above is not counted again");
  assert.match(markup, /<ol[^>]*><li>Nama A<\/li><li>Nama B<\/li><\/ol>/);
  assert.doesNotMatch(markup, /Doa Syafaat/);
  assert.match(markup, /Atas nama Kel\. Contoh/);
  assert.match(markup, /min-h-11/);
  const { getUpcomingWorshipServices } = await import("../src/lib/public/queries.mjs");
  const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL };
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  try { assert.deepEqual(await getUpcomingWorshipServices(), []); } finally { if (saved.url) process.env.NEXT_PUBLIC_SUPABASE_URL = saved.url; }
});

test("fixed-day services warn when dated on another weekday", async () => {
  const { weekdayWarning } = await import("../src/lib/worship/services.mjs");
  assert.equal(weekdayWarning("sabat", "2026-11-28"), null);
  assert.match(weekdayWarning("sabat", "2026-11-27"), /hari Jumat, bukan Sabat/);
  assert.equal(weekdayWarning("rabu_malam", "2026-12-02"), null);
  assert.match(weekdayWarning("rabu_malam", "2026-12-03"), /bukan Rabu/);
  assert.equal(weekdayWarning("bwa", "2026-12-03"), null);
  assert.equal(weekdayWarning("sabat", ""), null);
});
