import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { sabbathTime } from "../src/lib/weekly-schedule.mjs";

const link = { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); } };
const load = tsxLoader({ "next/link": link, "next/navigation": { usePathname: () => "/kontak", useRouter: () => ({}) } });

test("the Sabbath time comes from the published Sekolah Sabat row, in Indonesian time format", () => {
  const rows = [
    { name: "Ibadah Doa", day_of_week: 3, start_time: "19:00:00" },
    { name: "Ibadah Sabat", day_of_week: 6, start_time: "10:15:00" },
    { name: "Sekolah Sabat", day_of_week: 6, start_time: "09:00:00" },
  ];
  assert.deepEqual(sabbathTime(rows), { name: "Sekolah Sabat", time: "09.00 WITA" });
  // No Sekolah Sabat row: the earliest Saturday service.
  assert.deepEqual(sabbathTime(rows.slice(0, 2)), { name: "Ibadah Sabat", time: "10.15 WITA" });
  // Nothing published: the verified fixed time stays.
  assert.deepEqual(sabbathTime([]), { name: "Sekolah Sabat", time: "08.45 WITA" });
  assert.deepEqual(sabbathTime(undefined), { name: "Sekolah Sabat", time: "08.45 WITA" });
});

test("inner pages share a flat navy header with a back link, an overline and one h1", () => {
  const { PageHero, Accent } = load("src/components/sections/PageHero.jsx");
  const html = render(React.createElement(PageHero, {
    eyebrow: "Kontak", back: { href: "/", label: "Beranda" },
    title: React.createElement(React.Fragment, null, "Mari ", React.createElement(Accent, null, "terhubung")),
    description: "Deskripsi",
  }));
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.match(html, /data-testid="page-hero-back"[^>]*href="\/"|href="\/"[^>]*data-testid="page-hero-back"/);
  assert.match(html, />Beranda</);
  assert.match(html, /class="[^"]*eyebrow-c14/);
  assert.match(html, /<em[^>]*>terhubung<\/em>/);
  assert.doesNotMatch(html, /wave-edge|blur-3xl/, "C14 headers are flat: no waves or blurred orbs");
});

test("revealed content is visible without JavaScript", () => {
  const { Reveal } = load("src/components/motion/Reveal.jsx");
  const html = render(React.createElement(Reveal, { delay: 0.2 }, "Isi"));
  assert.match(html, /Isi/);
  assert.doesNotMatch(html, /opacity:\s*0/, "server markup must not hide content");
  assert.match(html, /data-reveal/);
});

test("servant search matches every word in name, role or unit and drops duplicates", async () => {
  const { searchServants } = await import("../src/lib/church/servants-public.mjs");
  const rows = [
    { category: "majelis", unit: "", role: "Anggota", honorific: "Sdr.", name: "Rio Contoh" },
    { category: "majelis", unit: "", role: "Anggota", honorific: "Sdr.", name: "Rio Contoh" },
    { category: "departemen", unit: "Pemuda", role: "Ketua", honorific: null, name: "Mila Contoh" },
  ];
  assert.deepEqual(searchServants(rows, ""), []);
  assert.equal(searchServants(rows, "rio").length, 1);
  assert.equal(searchServants(rows, "ketua pemuda")[0].name, "Mila Contoh");
  assert.deepEqual(searchServants(rows, "ketua rio"), []);
});

test("event .ics uses UTC times, escapes text and defaults to two hours", async () => {
  const { eventIcs } = await import("../src/lib/calendar-file.mjs");
  const ics = eventIcs({ slug: "uji", title: "Bakti, sosial; desa", starts_at: "2026-12-19T01:00:00Z", location: "Gereja" }, "https://contoh.test/kegiatan/uji");
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261219T010000Z\r\nDTEND:20261219T030000Z/);
  assert.ok(ics.includes("SUMMARY:Bakti\\, sosial\\; desa"), "commas and semicolons are escaped");
  assert.match(ics, /UID:uji@gmahkrinegetan\.web\.id/);
  assert.doesNotMatch(ics, /DESCRIPTION/);
});

test("photo viewer gestures: zoom bounds, double tap, swipe meaning and pan limits", async () => {
  const g = await import("../src/lib/media/viewer-gestures.mjs");
  assert.equal(g.clampZoom(9), 5);
  assert.equal(g.clampZoom(0.4), 1);
  assert.equal(g.toggleZoom(1), 2.4);
  assert.equal(g.toggleZoom(3), 1);
  assert.equal(g.swipeAction(-120, 10), "next");
  assert.equal(g.swipeAction(120, -20), "prev");
  assert.equal(g.swipeAction(10, 140), "close");
  assert.equal(g.swipeAction(30, 30), null);
  assert.equal(g.clampPan(500, 2, 400), 200);
  assert.equal(g.clampPan(-50, 1, 400), 0);
  // Zooming out from a pan valid at 5× must pull the photo back inside the 1.5× limits (Codex review, PR #198).
  assert.deepEqual(g.rescale({ scale: 5, x: 790, y: -580 }, 1.5, 400, 300), { scale: 1.5, x: 100, y: -75 });
  assert.deepEqual(g.rescale({ scale: 2, x: 50, y: 20 }, 0.5, 400, 300), { scale: 1, x: 0, y: 0 });
  // Pinch 2× → 4×, lift one finger: the remaining finger pans from the 4× view and its own position (Codex review, PR #198).
  const pinch = { startX: 100, startY: 100, view: { scale: 2, x: 0, y: 0 }, pinch: 80, moved: true };
  const rest = g.afterLift(pinch, { x: 210, y: 140 }, { scale: 4, x: 30, y: -10 });
  assert.deepEqual(rest, { startX: 210, startY: 140, view: { scale: 4, x: 30, y: -10 }, pinch: 80, moved: true });
});

test("Sekolah Sabat week: lesson by week from the quarter start, day index and Sabtu-Jumat dates", async () => {
  const { currentSabbathWeek } = await import("../src/lib/sabbath/week.mjs");
  const lessons = Array.from({ length: 13 }, (_, i) => ({ id: String(i + 1).padStart(2, "0"), title: `Pelajaran ${i + 1}` }));
  const week = currentSabbathWeek("26/09/2026–25/12/2026", lessons, "2026-12-16");
  assert.equal(week.lesson.id, "12");
  assert.equal(week.number, 12);
  assert.equal(week.today, 4, "Rabu is the fifth day");
  assert.deepEqual(week.days.map((d) => d.date), [12, 13, 14, 15, 16, 17, 18]);
  assert.equal(week.days[4].id, "05");
  assert.equal(currentSabbathWeek("26/09/2026–25/12/2026", lessons, "2026-12-26"), null);
  assert.equal(currentSabbathWeek(undefined, lessons, "2026-12-16"), null);
});
