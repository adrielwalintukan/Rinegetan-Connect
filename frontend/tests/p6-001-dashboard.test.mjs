// frontend/tests/p6-001-dashboard.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { ADMIN, EDITOR } from "./helpers/permissions.mjs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { countByStatus, loadDashboardStats, summarizePageViews, upcomingWithin, witaToday } from "../src/lib/staff/dashboard-stats.mjs";

const load = tsxLoader({});
const now = new Date("2026-12-01T02:00:00Z"); // 10.00 WITA
const base = { permissions: EDITOR, announcements: [], events: [], schedules: [], courses: [], prayer: [], visits: [], interest: [], onOpenTab() {}, now };
const render = (props) => renderToStaticMarkup(React.createElement(load("src/components/staff/DashboardOverview.tsx").DashboardOverview, { ...base, ...props }));

test("page views are zero-filled per WITA day and the top list is sorted", () => {
  const rows = [
    { day: "2026-12-01", path: "/", views: 5 },
    { day: "2026-12-01", path: "/kegiatan", views: 7 },
    { day: "2026-11-02", path: "/", views: 1 },
    { day: "2026-11-01", path: "/lama", views: 99 },
  ];
  const summary = summarizePageViews(rows, 30, "2026-12-01");
  assert.equal(summary.daily.length, 30);
  assert.deepEqual(summary.daily[0], { day: "2026-11-02", views: 1 });
  assert.deepEqual(summary.daily[29], { day: "2026-12-01", views: 12 });
  assert.equal(summary.total, 13);
  assert.deepEqual(summary.top, [{ path: "/kegiatan", views: 7 }, { path: "/", views: 6 }]);
  assert.equal(witaToday(new Date("2026-11-30T16:30:00Z")), "2026-12-01");
});

test("status counts and the seven-day agenda only use published events in range", () => {
  assert.deepEqual(countByStatus([{ status: "draft" }, { status: "published" }, { status: "published" }, { status: "archived" }]),
    { draft: 1, published: 2, archived: 1 });
  const events = [
    { id: "a", status: "published", starts_at: "2026-12-05T10:00:00Z" },
    { id: "b", status: "draft", starts_at: "2026-12-02T10:00:00Z" },
    { id: "c", status: "published", starts_at: "2026-12-09T10:00:00Z" },
    { id: "d", status: "published", starts_at: "2026-11-30T10:00:00Z" },
    { id: "e", status: "published", starts_at: "2026-12-02T10:00:00Z" },
  ];
  assert.deepEqual(upcomingWithin(events, now).map((event) => event.id), ["e", "a"]);
});

test("each statistic fails on its own and never exposes database errors", async () => {
  assert.deepEqual(await loadDashboardStats({}), { notifications: null, pageViews: null });
  const client = { rpc: async (name) => name === "notification_category_counts"
    ? { data: [{ category: "ibadah", total: "3" }], error: null }
    : { data: null, error: { message: "PRIVATE_SENTINEL" } } };
  assert.deepEqual(await loadDashboardStats(client), { notifications: [{ category: "ibadah", total: 3 }], pageViews: null });
});

test("editor never sees pastoral counts; admin sees new requests only", () => {
  assert.doesNotMatch(render({}), /Permohonan doa baru|Kunjungan baru|Minat belajar baru/);
  const markup = render({ permissions: ADMIN, prayer: [{ status: "new" }, { status: "prayed" }], visits: [], interest: [{ status: "new" }, { status: "new" }] });
  assert.match(markup, />1<\/span><span[^>]*>Permohonan doa baru/);
  assert.match(markup, />2<\/span><span[^>]*>Minat belajar baru/);
});

test("missing statistics and empty data render explicit messages", () => {
  const missing = render({ stats: { notifications: null, pageViews: null } });
  assert.equal(missing.match(/Data belum tersedia\./g)?.length, 2);
  assert.match(missing, /Tidak ada kegiatan atau jadwal pelayanan terbit dalam 7 hari ke depan\./);
  assert.doesNotMatch(missing, /PRIVATE_SENTINEL|error/i);
  const empty = render({ stats: { notifications: [], pageViews: [] } });
  assert.match(empty, /Belum ada kunjungan tercatat\./);
  for (const label of ["Pengumuman", "Ibadah", "Pelajari Alkitab", "Sekolah Sabat"]) assert.ok(empty.includes(label), label);
});

test("charts carry text values and an accessible summary", () => {
  const markup = render({
    announcements: [{ status: "published" }, { status: "draft" }],
    stats: { notifications: [{ category: "ibadah", total: 4 }], pageViews: [{ day: "2026-12-01", path: "/kegiatan", views: 3 }] },
  });
  assert.match(markup, /1 terbit · 1 draft · 0 arsip/);
  assert.match(markup, /aria-label="Grafik kunjungan harian, total 3 dalam 30 hari"/);
  assert.match(markup, /\/kegiatan/);
  assert.match(markup, /Jumlah halaman dibuka, bukan jumlah orang/);
});
