import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { sectionImage } from "../src/lib/section-media.mjs";

const read = (file) => readFileSync(resolve(import.meta.dirname, "..", file), "utf8");
const fallback = { src: "/images/gereja.jpeg", alt: "Gedung gereja" };

test("a banner slot uses the chosen photo and falls back to the built-in one", () => {
  assert.deepEqual(sectionImage(null, fallback), { src: "/images/gereja.jpeg", alt: "Gedung gereja", fit: "object-cover object-center" });
  assert.deepEqual(sectionImage({ image_url: "/api/media/file/a.jpg", alt_text: "Foto A", object_position: "top" }, fallback),
    { src: "/api/media/file/a.jpg", alt: "Foto A", fit: "object-cover object-top" });
  assert.equal(sectionImage({ image_url: "/x.jpg", alt_text: "x", object_position: "contain" }, fallback).fit, "object-contain");
});

test("every public photo has a Banner & Halaman slot, and the staff list matches the route", () => {
  const migration = read("../supabase/migrations/20261212000000_p6_016_banner_slots.sql");
  const staff = read("src/components/staff/SectionMediaManager.tsx");
  for (const key of ["home_visit", "home_card_visit", "home_card_prayer", "home_card_study"]) {
    assert.match(migration, new RegExp(`'${key}'`), key);
    assert.match(staff, new RegExp(`key: "${key}"`), key);
  }
  assert.doesNotMatch(staff, /home_welcome/, "the unused welcome slot is gone from the portal");
  assert.match(read("src/components/sections/VisitCTA.jsx"), /sectionMedia\?\.home_visit/);
  assert.match(read("src/components/sections/DigitalMinistrySection.jsx"), /sectionMedia\?\.\[card\.slot\]/);
  assert.match(read("src/app/(public)/pelayanan/page.tsx"), /getSiteSectionMedia\(\)/, "/pelayanan shows the same cards");
});

test("the visit section offers directions and falls back to the visit photo when 3D cannot run", () => {
  // C14 (2026-12-16) replaced the photo badge with the 3D facade; home_visit stays as its fallback.
  const visit = read("src/components/sections/VisitCTA.jsx");
  assert.match(visit, /href=\{ROUTE_URL\}/);
  assert.match(visit, /<ChurchModel photo=\{image\} \/>/);
  const model = read("src/components/sections/ChurchModel.jsx");
  assert.match(model, /rootMargin: "480px 0px"/, "three.js loads only near the viewport");
  assert.match(model, /import\("three"\)/);
  assert.match(model, /state === "failed"[\s\S]*<img src=\{photo\.src\}/);
});

test("waves reach past the section edge and wave sections do not clip vertically", () => {
  assert.match(read("src/components/sections/WaveEdge.jsx"), /"-top-\[2px\]" : "-bottom-\[2px\] rotate-180"/);
  for (const file of ["src/components/sections/EventsSection.jsx", "src/components/sections/DigitalMinistrySection.jsx", "src/components/sections/PageHero.jsx"]) {
    const source = read(file);
    assert.match(source, /relative isolate overflow-x-clip/, file);
    assert.doesNotMatch(source, /relative isolate overflow-hidden bg-/, file);
  }
});

test("time presets include 08:30 and 19:00", () => {
  assert.match(read("src/components/ui/DateTimeInput.tsx"), /\["08:30", "08:45", "09:00", "10:30", "18:00", "19:00"\]/);
});

test("home gallery tiles open the photo", async () => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  const { GalleryGrid } = tsxLoader({})("src/components/sections/GalleryGrid.tsx");
  const html = renderToStaticMarkup(React.createElement(GalleryGrid, {
    photos: [{ id: "p1", storage_path: "photos/a.jpg", alt_text: "Foto contoh", caption: null, public_download_enabled: false }],
  }));
  assert.match(html, /<button[^>]*data-testid="gallery-photo-p1"/);
  assert.match(html, /aria-label="Lihat foto: Foto contoh"/);
  assert.match(read("src/components/sections/MediaSection.jsx"), /<GalleryGrid photos=/);
});
