// frontend/tests/p6-005-portal-header.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { ADMIN, EDITOR } from "./helpers/permissions.mjs";
import { buildSearchIndex, buildStaffNotifications, initialsFromEmail, relativeTime, searchIndex, unreadCount } from "../src/lib/staff/portal-header.mjs";

const tabs = [{ id: "dashboard", label: "Dashboard" }, { id: "announcements", label: "Pengumuman" }, { id: "worship", label: "Jadwal Pelayanan" }, { id: "courses", label: "Pelajari Alkitab" }];
const sources = {
  announcements: [{ id: "a1", title: "Pengumuman Perjamuan Kudus", status: "published" }, { id: "a2", title: "Rapat panitia", status: "draft" }],
  events: [{ id: "e1", title: "Kegiatan tersembunyi", status: "published" }],
  worship: [{ id: "w1", service_type: "rabu_malam", service_date: "2026-12-02", location: "Gedung Gereja" }],
  courses: [{ id: "c1", title: "Dasar Iman" }],
  lessons: [{ id: "l1", title: "Doa dan Iman", position: 2 }],
};

test("search covers menus and loaded content of tabs the role can open", () => {
  const index = buildSearchIndex({ tabs, sources });
  assert.ok(!index.some((entry) => entry.tab === "events"), "no entries for a tab the role cannot open");
  assert.deepEqual(searchIndex(index, "pengumuman").map((entry) => entry.key), ["menu:announcements", "announcements:a1", "announcements:a2"]);
  assert.deepEqual(searchIndex(index, "RAPAT draft").map((entry) => entry.key), ["announcements:a2"]);
  assert.deepEqual(searchIndex(index, "rabu").map((entry) => entry.tab), ["worship"]);
  assert.deepEqual(searchIndex(index, "iman").map((entry) => entry.key), ["courses:c1", "courses:l1"]);
  assert.deepEqual(searchIndex(index, "   "), []);
  assert.equal(searchIndex(index, "a", 2).length, 2);
});

test("notifications are real pending items; pastoral ones only for admin and without names", () => {
  const input = {
    today: "2026-12-01",
    prayer: [{ id: "p1", status: "new", name: "PRIVATE_NAME", request: "PRIVATE_TEXT", created_at: "2026-12-01T01:00:00Z" }, { id: "p2", status: "prayed", created_at: "2026-12-01T02:00:00Z" }],
    visits: [{ id: "v1", status: "new", created_at: "2026-11-30T01:00:00Z" }],
    interest: [],
    imports: [{ id: "i1", status: "pending", course_title: "Materi impor", created_at: "2026-11-29T01:00:00Z" }, { id: "i2", status: "approved", created_at: "2026-11-29T01:00:00Z" }],
    worship: [
      { id: "w1", status: "draft", service_type: "sabat", service_date: "2026-12-05", updated_at: "2026-12-01T03:00:00Z" },
      { id: "w2", status: "draft", service_type: "sabat", service_date: "2026-12-12", updated_at: "2026-12-01T03:00:00Z" },
      { id: "w3", status: "published", service_type: "sabat", service_date: "2026-12-05", updated_at: "2026-12-01T03:00:00Z" },
    ],
  };
  const admin = buildStaffNotifications({ permissions: ADMIN, ...input });
  assert.deepEqual(admin.map((item) => item.key), ["worship:w1", "prayer:p1", "visit:v1", "import:i1"]);
  assert.doesNotMatch(JSON.stringify(admin), /PRIVATE_/);
  assert.match(admin[0].detail, /Ibadah Sabat, Sabat, 5 Desember 2026/);
  assert.deepEqual(buildStaffNotifications({ permissions: EDITOR, ...input }).map((item) => item.key), ["worship:w1"]);
  assert.equal(unreadCount(admin, null), 4);
  assert.equal(unreadCount(admin, "2026-12-01T00:30:00Z"), 2);
  assert.equal(unreadCount(admin, "not-a-date"), 4);
});

test("relative time and initials", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.equal(relativeTime("2026-12-01T11:59:40Z", now), "baru saja");
  assert.equal(relativeTime("2026-12-01T11:15:00Z", now), "45 menit lalu");
  assert.equal(relativeTime("2026-12-01T09:00:00Z", now), "3 jam lalu");
  assert.equal(relativeTime("2026-11-29T12:00:00Z", now), "2 hari lalu");
  assert.match(relativeTime("2026-10-01T12:00:00Z", now), /Okt 2026/);
  assert.equal(initialsFromEmail("budi.santoso@example.test"), "BS");
  assert.equal(initialsFromEmail("admin@example.test"), "AD");
});

test("worship form names the missing date or time instead of a generic error", async () => {
  const { readFileSync } = await import("node:fs");
  const dialog = readFileSync(new URL("../src/components/staff/WorshipServiceDialog.tsx", import.meta.url), "utf8");
  assert.match(dialog, /Pilih tanggal ibadah\./);
  assert.match(dialog, /Isi jam mulai\./);
});
