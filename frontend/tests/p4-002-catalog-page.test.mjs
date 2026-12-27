import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { selectSabbathCatalog } from "../src/lib/sabbath/catalog.mjs";

const load = tsxLoader();
const Page = load("src/components/pages/SekolahSabatPage.jsx").default;
const render = (catalog) => renderToStaticMarkup(React.createElement(Page, { catalog, initialSchedules: [] }));
const materialSection = (markup) => markup.match(/<section[^>]*aria-labelledby="ss-materials-title"[\s\S]*?<\/section>/)?.[0] || "";

test("reader materials lead the page and the removed local class cards stay gone", () => {
  const markup = render({ status: "available", classes: [] });
  assert.ok(markup.indexOf('aria-labelledby="ss-materials-title"') >= 0);
  assert.doesNotMatch(markup, /ss-local-title|ss-class-|Bertumbuh bersama di gereja/);
});

test("the lesson link is a real pill button, not underlined text", () => {
  const section = materialSection(render({ status: "available", classes: [{ classId: "adult", label: "Dewasa",
    quarterly: { id: "2026-04", title: "Judul", credits: [], lessons: [] },
    sourceUrl: "https://sabbath-school.adventech.io/in/2026-04" }] }));
  assert.match(section, /<a href="\/sekolah-sabat\/2026-04" class="btn-primary[^"]*">/);
});

test("closed catalog separates unavailable materials without false actions", () => {
  const markup = render({ status: "unavailable", classes: [] });
  const section = materialSection(markup);
  assert.match(section, /Materi Sekolah Sabat/);
  assert.match(section, /Materi belum tersedia/);
  assert.doesNotMatch(section, /<img|<a |<button|role="tab/);
  assert.equal((markup.match(/<h1[ >]/g) || []).length, 1);
});

test("available synthetic catalog renders class order and escaped attribution without a reader", () => {
  const classes = selectSabbathCatalog(["adult", "primary"].map((classId) => ({ classId, payload: {
    quarterly: { id: "2026-01", index: "id-2026-01", lang: "id", title: "Judul <script>contoh</script>",
      cover: "https://sabbath-school.adventech.io/synthetic.jpg",
      credits: [{ name: "Penerbit", value: "Sumber <script>contoh</script>" }] },
    lessons: [{ id: "01", index: "id-2026-01-01", title: "Satu" }],
  } })));
  const section = materialSection(render({ status: "available", classes }));
  assert.ok(section.indexOf("Primary") >= 0);
  assert.ok(section.indexOf("Primary") < section.indexOf("Dewasa"));
  assert.match(section, /Penerbit/);
  assert.match(section, /Sumber &lt;script&gt;contoh&lt;\/script&gt;/);
  assert.doesNotMatch(section, /<script>|<img|<button|role="tab|Materi belum tersedia/);
});

test("verified live catalog shows period, source link and fetch time rather than a false internal reader", () => {
  const section = materialSection(render({ status: "available", classes: [{ classId: "adult", label: "Dewasa",
    quarterly: { id: "2026-04", title: "Judul nyata", credits: [], lessons: [{ id: "01" }] },
    period: "26/09/2026–25/12/2026", sourceUrl: "https://sabbath-school.adventech.io/in/2026-04",
    fetchedAt: "2026-11-10T00:00:00Z" }] }));
  assert.match(section, /26\/09\/2026–25\/12\/2026/);
  assert.match(section, /href="https:\/\/sabbath-school.adventech.io\/in\/2026-04"/);
  assert.match(section, /Lihat pelajaran Sekolah Sabat/);
  assert.match(section, /Buka materi di Adventech/);
  assert.match(section, /Sumber: Adventech/);
  assert.match(section, /datetime="2026-11-10T00:00:00Z"/i);
});

test("source outage does not claim permission is still pending", () => {
  const section = materialSection(render({ status: "unavailable", classes: [] }));
  assert.match(section, /Coba lagi/);
  assert.doesNotMatch(section, /izin penggunaannya|setelah sumber dan izin/);
});

test("closed gate never renders supplied material even if entries exist", () => {
  const section = materialSection(render({ status: "unavailable", classes: [{ label: "PRIVATE_SENTINEL" }] }));
  assert.match(section, /Materi belum tersedia/);
  assert.doesNotMatch(section, /PRIVATE_SENTINEL/);
});

test("public route consumes closed server catalog without staff or source access", async () => {
  let catalogs = 0;
  let connected = false;
  const route = tsxLoader({
    "next/server": { connection: async () => { connected = true; } },
    "server-only": {},
    "@/lib/supabase/server": { createServerSupabaseClient: async () => { throw new Error("must not connect"); } },
    "@/lib/public/queries": { getPublishedSchedules: async () => [], getSiteSectionMedia: async () => ({}) },
    "@/lib/sabbath/server": { loadSabbathCatalog: async () => { assert.equal(connected, true, "catalog date must be evaluated per request, not during ISR prerender"); catalogs++; return { status: "unavailable", classes: [] }; } },
  })("src/app/(public)/sekolah-sabat/page.tsx").default;
  const element = await route();
  assert.deepEqual(element.props.catalog, { status: "unavailable", classes: [] });
  assert.equal(catalogs, 1);
});

test("archive card links to the original quarter, lessons and earlier issues", () => {
  const section = materialSection(render({ status: "available", archived: true, reason: "unpublished",
    archives: [{ id: "2025-04", title: "Sebelumnya" }],
    classes: [{ classId: "adult", label: "Dewasa", period: "26/09/2026–25/12/2026",
      quarterly: { id: "2026-04", title: "Judul", credits: [], lessons: [{ id: "01", title: "Pertama" }] },
      sourceUrl: "https://sabbath-school.adventech.io/in/2026-04" }] }));
  assert.match(section, /Materi triwulan terbaru belum tersedia. Anda masih dapat mengakses pelajaran triwulan sebelumnya./);
  assert.match(section, /Arsip/);
  assert.doesNotMatch(section, /Triwulan aktif/);
  for (const path of ["2026-04", "2026-04/01", "2025-04"]) assert.ok(section.includes(`href="/sekolah-sabat/${path}"`));
});

test("the archive picker is independent of the featured card", () => {
  const archives = [{ id: "2025-04", title: "Judul arsip" }];
  const active = materialSection(render({ status: "available", archived: false, archives,
    classes: [{ classId: "adult", label: "Dewasa", quarterly: { id: "2026-01", title: "Baru", lessons: [], credits: [] } }] }));
  assert.match(active, /href="\/sekolah-sabat\/2025-04"/);
  assert.doesNotMatch(active, /terbaru belum tersedia/);
  for (const status of ["invalid", "unavailable"]) {
    const section = materialSection(render({ status, archives, classes: [] }));
    assert.match(section, /Judul arsip/);
    assert.match(section, status === "invalid" ? /tidak valid/ : /belum dapat dihubungi/);
  }
});
