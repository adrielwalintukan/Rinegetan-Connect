// frontend/tests/p6-001-staff-shell.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADMIN, EDITOR } from "./helpers/permissions.mjs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const load = tsxLoader({ "next/navigation": { useRouter: () => ({ refresh() {} }) } });
const render = (role, extra = {}) => {
  const { StaffDashboard } = load("src/components/staff/StaffDashboard.tsx");
  return renderToStaticMarkup(React.createElement(StaffDashboard, {
    userEmail: "staff@example.test", currentUserId: "staff-test", permissions: role === "admin" ? ADMIN : EDITOR, roleName: role, initialTab: "announcements",
    initialAnnouncements: [], initialEvents: [], initialSchedules: [], initialAuditLogs: [], ...extra,
  }));
};

test("editor sees grouped content menus but no congregation or settings menus", () => {
  const markup = render("editor");
  for (const text of ['aria-label="Buka menu"', 'aria-controls="staff-drawer"', "Ringkasan", "Konten", "Media", "Pengumuman", "Pelayan Jemaat", "Banner Halaman", 'aria-label="Akun staff@example.test"', "Cari menu dan konten portal", 'aria-label="Notifikasi"', "Portal Staff"]) {
    assert.ok(markup.includes(text), text);
  }
  for (const text of ["Minat belajar", "Log Audit", "Kelola Staff", "Portal Staf<"]) assert.ok(!markup.includes(text), text);
  assert.doesNotMatch(markup, />Jemaat<\/p>/, "the congregation group is for Admin only (the Pelayan Jemaat menu is content)");
  assert.match(markup, /<h1[^>]*>Pengumuman<\/h1>/);
});

test("admin sees congregation and settings menus with a badge of new requests", () => {
  const prayer = { id: "p1", status: "new", request: "Doa uji", created_at: "2026-12-01T00:00:00Z" };
  const markup = render("admin", { initialPrayerRequests: [prayer, { ...prayer, id: "p2", status: "prayed" }] });
  for (const text of ["Jemaat", "Doa", "Kunjungan", "Pengaturan", "Log Audit", "Kelola Staff"]) assert.ok(markup.includes(text), text);
  assert.match(markup, /aria-label="1 baru"/);
  assert.match(markup, /aria-label="Notifikasi, 1 belum dilihat"/);
});

test("drawer is an accessible modal with escape, focus trap and touch-size targets", () => {
  const sidebar = read("components/staff/StaffSidebar.tsx");
  assert.match(sidebar, /staff-scroll/);
  assert.match(read("app/globals.css"), /\.staff-scroll::-webkit-scrollbar-thumb/);
  for (const text of ['role="dialog"', 'aria-modal="true"', '"Escape"', '"Tab"', "menuButton.current?.focus()", "min-h-11", "motion-reduce", "lg:hidden", "lg:block"]) {
    assert.ok(sidebar.includes(text), text);
  }
  assert.match(read("components/staff/StaffDashboard.tsx"), /localStorage\.setItem\(STAFF_DEVICE_KEY, "1"\)/);
});
