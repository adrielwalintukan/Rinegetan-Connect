import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { announcementFeed } from "../src/lib/public/announcements.mjs";
import test from "node:test";
import { homeAgenda, normalizeWorshipForm } from "../src/lib/worship/services.mjs";
import { ALLOWED_FIELDS, SUPPORTED_ENTITIES } from "../src/lib/staff/content-mutations.mjs";

const root = resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(resolve(root, file), "utf8");
const now = new Date("2026-12-02T03:00:00Z"); // 11.00 WITA, Wednesday

// Synthetic people only.
const service = (id, date, time, extra = {}) => ({
  id, service_type: "rabu_malam", service_date: date, start_time: time, end_time: null, location: "Gereja", status: "published",
  roles: [{ role: "Pembawa Acara", names: ["Sdr. Contoh A"] }, { role: "Pembawa Renungan", names: ["Sdr. Contoh B"] }, { role: "Doa Buka", names: [] }],
  ...extra,
});
const event = (id, startsAt, endsAt) => ({ id, title: `Kegiatan ${id}`, starts_at: startsAt, ends_at: endsAt });

test("home agenda mixes upcoming events and services by WITA date and time", () => {
  const items = homeAgenda(
    [event("lalu", "2026-11-20T01:00:00Z", "2026-11-20T03:00:00Z"), event("baksos", "2026-12-05T01:00:00Z", "2026-12-05T04:00:00Z")],
    [service("s1", "2026-12-02", "19:00:00"), service("s2", "2026-12-05", "08:45:00")],
    now,
  );
  assert.deepEqual(items.map((item) => item.id), ["ibadah-s1", "ibadah-s2", "baksos"], "past events drop out; 08.45 WITA comes before 09.00 WITA");
  assert.equal(items[0].title, "Ibadah Rabu Malam");
  assert.equal(items[0].category, "Ibadah");
  assert.equal(items[0].summary, "Pembawa Renungan: Sdr. Contoh B", "the card shows the lead role");
  assert.equal(homeAgenda(null, [], now).length, 0);
  assert.equal(homeAgenda([], Array.from({ length: 9 }, (_, i) => service(`x${i}`, "2026-12-03", "19:00")), now).length, 6, "at most six cards");
});

test("only a service ticked 'announce' reaches the Pengumuman Jemaat strip, with its whole roster", () => {
  const homeAnnouncements = (notes, worship) => announcementFeed(notes, [], worship, now);
  const latest = { status: "published", published_at: now.toISOString(), id: "a1", title: "Rapat jemaat", body: "isi", created_at: "2026-12-01T00:00:00Z" };
  assert.deepEqual(homeAnnouncements([latest], [service("s1", "2026-12-02", "19:00")]).map((item) => item.id), ["a1"]);
  const items = homeAnnouncements([latest], [service("s1", "2026-12-02", "19:00"), service("s2", "2026-12-09", "19:00", { announce: true })]);
  assert.deepEqual(items.map((item) => item.id), ["s2", "a1"]);
  assert.equal(items[0].summary, "Pembawa Acara: Sdr. Contoh A · Pembawa Renungan: Sdr. Contoh B", "empty roles are left out");
  assert.equal(items[0].date_label, "Rabu, 9 Desember 2026, 19.00 WITA");
  assert.deepEqual(homeAnnouncements([], []), []);
});

test("the announce choice is saved and defaults to off", () => {
  assert.equal(normalizeWorshipForm({ announce: true }).announce, true);
  assert.equal(normalizeWorshipForm({ announce: "true" }).announce, false, "only a real boolean counts");
  assert.equal(normalizeWorshipForm({}).announce, false);
  assert.ok(ALLOWED_FIELDS.worship_services.includes("announce"));
  assert.match(read("src/components/staff/WorshipServiceDialog.tsx"), /Tampilkan juga di Pengumuman Jemaat/);
});

test("Departemen is gone from the Portal Staff, the public site and the database", () => {
  assert.ok(!SUPPORTED_ENTITIES.includes("departments"));
  assert.doesNotMatch(read("src/components/staff/StaffSidebar.tsx"), /"departments"/);
  assert.doesNotMatch(read("src/components/staff/StaffDashboard.tsx"), /departments/);
  assert.ok(!existsSync(resolve(root, "src/components/sections/DepartmentsSection.jsx")));
  const sql = read("../supabase/migrations/20261208000000_p6_014_ibadah_satu_input.sql");
  assert.match(sql, /drop table public\.departments;/);
  assert.match(sql, /add column announce boolean not null default false/);
});
