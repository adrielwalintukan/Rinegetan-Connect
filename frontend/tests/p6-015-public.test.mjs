import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { weeklyRows } from "../src/lib/weekly-schedule.mjs";

const read = (file) => readFileSync(resolve(import.meta.dirname, "..", file), "utf8");

test("weekly rows read the same on the home page and Sekolah Sabat", () => {
  assert.deepEqual(weeklyRows([{ day_of_week: 6, name: "Ibadah Sabat", start_time: "08:30:00" }, { day_of_week: 3, title: "Ibadah Malam Rabu", start_time: "19:00:00" }]), [
    { day: "Sabat (Sabtu)", name: "Ibadah Sabat", time: "08:30 WITA" },
    { day: "Rabu", name: "Ibadah Malam Rabu", time: "19:00 WITA" },
  ]);
  assert.match(read("src/components/pages/SekolahSabatPage.jsx"), /weeklyRows\(/);
  const sabbath = read("src/components/sections/SabbathSection.jsx");
  assert.match(sabbath, /weeklyRows\(/);
  assert.match(sabbath, /Rencanakan kunjungan/, "the visit button stays");
  assert.match(read("src/app/(public)/page.tsx"), /getPublishedSchedules\(\)/);
});

test("an event has its own page that 404s for unknown or draft slugs", () => {
  const file = "src/app/(public)/kegiatan/[slug]/page.tsx";
  assert.ok(existsSync(resolve(import.meta.dirname, "..", file)));
  const page = read(file);
  assert.match(page, /getPublishedEventBySlug/);
  assert.match(page, /notFound\(\)/);
  assert.match(page, /generateMetadata/);
  assert.match(page, /<FlyerImage[^>]*zoomable/);
});

test("agenda cards link to their page and flyers are shown whole", () => {
  const section = read("src/components/sections/EventsSection.jsx");
  assert.match(section, /event\.href/);
  assert.match(section, /<FlyerImage/);
  assert.match(read("src/components/sections/FlyerImage.tsx"), /object-contain/);
  const kegiatan = read("src/components/pages/KegiatanPage.jsx");
  assert.match(kegiatan, /\/kegiatan\/\$\{/);
  assert.match(kegiatan, /mt-8 flex flex-wrap gap-2/, "filters keep a gap from the roster above");
  const worship = read("src/components/sections/WorshipScheduleSection.tsx");
  assert.match(worship, /id=\{`ibadah-\$\{service\.id\}`\}/);
  assert.match(worship, /otherRoles\(/);
  assert.match(worship, /serviceTitle\(/);
});
