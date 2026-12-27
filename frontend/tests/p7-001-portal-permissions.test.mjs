// frontend/tests/p7-001-portal-permissions.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { ADMIN, EDITOR, PASTORAL } from "./helpers/permissions.mjs";

const load = tsxLoader({ "next/navigation": { useRouter: () => ({ refresh() {} }) } });
const render = (permissions, extra = {}) => {
  const { StaffDashboard } = load("src/components/staff/StaffDashboard.tsx");
  return renderToStaticMarkup(React.createElement(StaffDashboard, {
    userEmail: "staff@example.test", currentUserId: "staff-test", permissions, roleName: "Peran Uji", initialTab: "dashboard",
    initialAnnouncements: [], initialEvents: [], initialSchedules: [], initialAuditLogs: [], ...extra,
  }));
};
// Menu labels in the desktop sidebar (the drawer is closed in a static render).
const menu = (markup) => [...new Set([...markup.matchAll(/<span class="flex-1 truncate">([^<]+)<\/span>/g)].map((m) => m[1]))];
const heading = (markup) => markup.match(/<h1[^>]*>([^<]+)<\/h1>/)[1];
const assignment = { id: "a1", term_year: new Date().getFullYear(), person_id: "p1", category: "majelis", unit: "", role: "Anggota", position: 1, status: "draft" };
const people = [{ id: "p1", full_name: "Uji Contoh", honorific: null, photo_asset_id: null }];

test("the Editor preset shows exactly today's editor menus", () => {
  assert.deepEqual(menu(render(EDITOR)).sort(), ["Banner Halaman", "Dashboard", "Jadwal Pelayanan", "Jadwal Rutin", "Kegiatan", "Media &amp; Galeri",
    "Notifikasi Jemaat", "Pelajari Alkitab", "Pelayan Jemaat", "Pengumuman"].sort());
});

test("the Superadmin preset still sees every menu", () => {
  for (const label of ["Minat belajar", "Doa", "Kunjungan", "Log Audit", "Kelola Staff", "Pengumuman"]) assert.ok(menu(render(ADMIN)).includes(label), label);
});

test("the Pastoral preset sees only its menus and reads servants without editing", () => {
  assert.deepEqual(menu(render(PASTORAL)).sort(), ["Dashboard", "Doa", "Kunjungan", "Minat belajar", "Pelayan Jemaat"].sort());
  const servants = render(PASTORAL, { initialTab: "servants", initialChurchPeople: people, initialChurchAssignments: [assignment] });
  assert.equal(heading(servants), "Pelayan Jemaat");
  assert.match(servants, /Uji Contoh/);
  for (const text of ["Tambah", "Impor dari teks", ">Edit<", "Terbitkan"]) assert.ok(!servants.includes(text), text);
});

test("a tab the account may not open falls back to the dashboard", () => {
  assert.equal(heading(render(["dasbor.lihat", "pastoral.doa"], { initialTab: "visit" })), "Dashboard");
  assert.equal(heading(render(EDITOR, { initialTab: "staff" })), "Dashboard");
});

test("delete buttons follow the module's hapus right, not the role name", () => {
  const servants = (permissions) => render(permissions, { initialTab: "servants", initialChurchPeople: people, initialChurchAssignments: [assignment] });
  assert.doesNotMatch(servants(EDITOR), /aria-label="Hapus Uji Contoh"/);
  assert.match(servants([...EDITOR, "jemaat.hapus"]), /aria-label="Hapus Uji Contoh"/);
});

test("the top bar shows the role's display name", () => {
  assert.match(render(EDITOR), /Peran Uji/);
});

test("the staff page loads private data per right and drops a tab the account may not open", () => {
  const page = readFileSync(new URL("../src/app/staff/(protected)/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /staff\.role\b/);
  for (const code of ["pastoral.minat", "pastoral.doa", "pastoral.kunjungan", "pastoral.bersihkan", "staf.kelola"]) assert.ok(page.includes(`"${code}"`), code);
  assert.match(page, /TAB_PERMISSION/);
});

test("the banners tab is a read-only preview without media.kelola", () => {
  const sectionMedia = { home_hero: { section_key: "home_hero", asset_id: "x1", image_url: "/x.jpg", url: "/x.jpg", alt_text: "Contoh", caption: null, object_position: "center" } };
  const banners = (permissions) => render(permissions, { initialTab: "banners", initialSectionMedia: sectionMedia });
  const readOnly = banners(["dasbor.lihat", "media.lihat"]);
  assert.match(readOnly, /Kustom Aktif/);
  for (const text of ["Pilih dari Galeri", "Unggah Baru", "Kembalikan ke gambar bawaan", ">Tengah<"]) assert.ok(!readOnly.includes(text), text);
  const editable = banners(["dasbor.lihat", "media.lihat", "media.kelola"]);
  for (const text of ["Pilih dari Galeri", "Unggah Baru", "Kembalikan ke gambar bawaan", ">Tengah<"]) assert.ok(editable.includes(text), text);
});

test("staff with any role except Superadmin can be managed, and the badge shows the role name", () => {
  const { StaffManager } = load("src/components/staff/StaffManager.tsx");
  const member = (id, role, role_name) => ({ id, display_name: `Uji ${id}`, is_active: true, created_at: "2026-01-01T00:00:00Z", role, role_name });
  const markup = renderToStaticMarkup(React.createElement(StaffManager, {
    currentUserId: "me", onNotification() {},
    initialStaff: [member("a", "admin", "Superadmin"), member("b", "bendahara", "Bendahara"), member("e", "editor", "Editor konten")],
  }));
  assert.match(markup, /Bendahara/);
  assert.match(markup, /Superadmin/);
  assert.match(markup, /aria-label="Nonaktifkan Uji b"/);
  assert.match(markup, /aria-label="Nonaktifkan Uji e"/);
  assert.doesNotMatch(markup, /aria-label="Nonaktifkan Uji a"/);
});

test("staff lifecycle copy does not assume the target is an Editor", () => {
  const source = readFileSync(new URL("../src/components/staff/StaffManager.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /Editor ini|bukan Editor/);
});

test("Kelola Staff reports a directory error instead of displaying an empty list", () => {
  const props = { initialTab: "staff", initialStaff: null };
  assert.match(render(ADMIN, props), /Daftar staf belum dapat dimuat/);
  assert.doesNotMatch(render(EDITOR, props), /Daftar staf belum dapat dimuat/);
});

test("Kelola Staff displays the linked email for self and inactive staff, with a missing email fallback", () => {
  const { StaffManager } = load("src/components/staff/StaffManager.tsx");
  const markup = renderToStaticMarkup(React.createElement(StaffManager, {
    currentUserId: "me", onNotification() {},
    initialStaff: [
      { id: "me", display_name: "Saya", email: "saya@example.invalid", is_active: true, role: "admin" },
      { id: "old", display_name: "Lama", email: "alamat.panjang.sekali@example.invalid", is_active: false, role: "editor" },
      { id: "missing", display_name: "Tanpa email", email: null, is_active: true, role: null },
    ],
  }));
  assert.match(markup, /Saya.*saya@example\.invalid/);
  assert.match(markup, /Lama.*alamat\.panjang\.sekali@example\.invalid/);
  assert.match(markup, /Email belum tersedia/);
});
