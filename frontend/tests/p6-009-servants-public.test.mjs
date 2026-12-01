// frontend/tests/p6-009-servants-public.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { displayName, groupCategory, initialsOf, latestTerm } from "../src/lib/church/servants-public.mjs";
import { getPublishedServants, triggerPublicRevalidation } from "../src/lib/public/queries.mjs";
import { SERVANT_PAGES, SERVANTS_BASE, NAV_GROUPS } from "../src/data/content.js";

// Synthetic names only (no real congregation members).
const entry = (over) => ({ id: over.name, category: "majelis", unit: "", role: "Anggota", position: 1, honorific: null, photoUrl: null, ...over });
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

test("the newest term with published rows wins", () => {
  assert.deepEqual(latestTerm([]), { termYear: null, rows: [] });
  const rows = [{ term_year: 2030, id: "a" }, { term_year: 2031, id: "b" }, { term_year: 2031, id: "c" }];
  assert.deepEqual(latestTerm(rows), { termYear: 2031, rows: rows.slice(1) });
});

test("leaders come first, pimpinan keeps its fixed order, departments are alphabetical", () => {
  const people = [
    entry({ name: "Cici Contoh", category: "pimpinan", unit: "Bendahara Jemaat", role: "Bendahara" }),
    entry({ name: "Anton Contoh", category: "pimpinan", unit: "Ketua Jemaat", role: "Ketua", position: 2 }),
    entry({ name: "Budi Contoh", category: "pimpinan", unit: "Ketua Jemaat", role: "Ketua", position: 1 }),
    entry({ name: "Dina Contoh", category: "pimpinan", unit: "Sekretaris Jemaat", role: "Wakil", position: 2 }),
    entry({ name: "Eko Contoh", category: "pimpinan", unit: "Sekretaris Jemaat", role: "Sekretaris", position: 1 }),
  ];
  assert.deepEqual(groupCategory(people, "pimpinan").map((group) => [group.unit, group.people.map((person) => person.name)]), [
    ["Ketua Jemaat", ["Budi Contoh", "Anton Contoh"]],
    ["Sekretaris Jemaat", ["Eko Contoh", "Dina Contoh"]],
    ["Bendahara Jemaat", ["Cici Contoh"]],
  ]);
  const departments = [
    entry({ name: "Fajar Contoh", category: "departemen", unit: "Pria Advent", role: "Wakil", position: 2 }),
    entry({ name: "Gita Contoh", category: "departemen", unit: "Pria Advent", role: "Pemimpin", position: 1 }),
    entry({ name: "Hadi Contoh", category: "departemen", unit: "Dorkas", role: "Pemimpin" }),
  ];
  assert.deepEqual(groupCategory(departments, "departemen").map((group) => [group.unit, group.people.map((person) => person.name)]), [
    ["Dorkas", ["Hadi Contoh"]], ["Pria Advent", ["Gita Contoh", "Fajar Contoh"]],
  ]);
  assert.deepEqual(groupCategory(people, "majelis"), []);
  assert.equal(displayName({ name: "Anton Contoh", honorific: "Sdr." }), "Sdr. Anton Contoh");
  assert.equal(initialsOf("Anton Contoh Lama"), "AC");
});

// A fake public client that answers the three queries getPublishedServants makes.
function fakeClient({ assets }) {
  const assignments = [
    { id: "x1", term_year: 2030, category: "majelis", unit: "", role: "Anggota", position: 1, person: { full_name: "Lama Contoh", honorific: null, photo_asset_id: null } },
    { id: "x2", term_year: 2031, category: "majelis", unit: "", role: "Anggota", position: 1, person: { full_name: "Anton Contoh", honorific: "Sdr.", photo_asset_id: "asset-ok" } },
    { id: "x3", term_year: 2031, category: "majelis", unit: "", role: "Anggota", position: 2, person: { full_name: "Budi Contoh", honorific: null, photo_asset_id: "asset-no-consent" } },
    { id: "x4", term_year: 2031, category: "diakon", unit: "", role: "Anggota", position: 1, person: null },
  ];
  const calls = { assets: [] };
  return {
    calls,
    from(table) {
      const chain = {
        select: () => chain,
        eq(column, value) { calls[table] = [...(calls[table] ?? []), `${column}=${value}`]; return chain; },
        is(column, value) { calls[table] = [...(calls[table] ?? []), `${column} is ${value}`]; return chain; },
        in(column, ids) { calls.assetIds = ids; return chain; },
        limit: async () => ({ data: assignments, error: null }),
        then: (resolve) => resolve({ data: table === "media_assets" ? assets : assignments, error: null }),
      };
      return chain;
    },
  };
}

test("the query keeps only the newest term, drops rows without a person, and shows a photo only for allowed assets", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-key";
  const client = fakeClient({ assets: [{ id: "asset-ok", storage_path: "derivatives/uji.jpg" }] });
  const result = await getPublishedServants(client);
  assert.equal(result.termYear, 2031);
  assert.deepEqual(result.entries.map((row) => [row.name, row.honorific, Boolean(row.photoUrl)]), [["Anton Contoh", "Sdr.", true], ["Budi Contoh", null, false]]);
  assert.ok(client.calls.media_assets.includes("consent_status=approved") && client.calls.media_assets.includes("status=published") && client.calls.media_assets.includes("hidden_at is null"));
  assert.deepEqual(client.calls.assetIds.sort(), ["asset-no-consent", "asset-ok"]);
});

const load = tsxLoader({ "next/link": { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); } },
  "@/components/motion/Reveal": { Reveal: ({ children }) => React.createElement("div", null, children) } });
const data = { termYear: 2031, entries: [entry({ name: "Anton Contoh", honorific: "Sdr.", category: "pimpinan", unit: "Ketua Jemaat", role: "Ketua", photoUrl: "/api/media/file/derivatives/uji.jpg" }), entry({ name: "Budi Contoh" })] };

test("cards show the photo or initials, the title, the role and nothing private", () => {
  const { ServantCard } = load("src/components/sections/ServantCard.tsx");
  const photo = renderToStaticMarkup(React.createElement(ServantCard, { entry: data.entries[0] }));
  assert.match(photo, /<img src="\/api\/media\/file\/derivatives\/uji\.jpg" alt="Foto Sdr\. Anton Contoh"/);
  assert.match(photo, />Sdr\. Anton Contoh<\/p>/);
  assert.match(photo, />Ketua<\/p>/);
  const plain = renderToStaticMarkup(React.createElement(ServantCard, { entry: data.entries[1] }));
  assert.doesNotMatch(plain, /<img/);
  assert.match(plain, />BC<\/span>/);
});

test("group pages render the term, unit headings and the group chips; empty data gives a clear message", () => {
  const { ServantsGroupPage, ServantsIndexPage } = load("src/components/pages/ServantsPage.tsx");
  const pimpinan = SERVANT_PAGES.find((page) => page.slug === "pimpinan-jemaat");
  const html = renderToStaticMarkup(React.createElement(ServantsGroupPage, { page: pimpinan, data }));
  assert.match(html, /Periode 2031/);
  assert.match(html, /<h1[^>]*>Pimpinan Jemaat<\/h1>/);
  assert.match(html, /<h2[^>]*>Ketua Jemaat<\/h2>/);
  assert.match(html, /aria-current="page"[^>]*>Pimpinan Jemaat</);
  assert.match(html, /<ul class="flex flex-wrap justify-center/, "rows are centred");
  assert.match(html, /<h2[^>]*text-center|class="mb-8 text-center"/, "unit headings are centred");
  for (const page of SERVANT_PAGES) assert.ok(html.includes(`href="${page.href}"`), page.href);
  const empty = renderToStaticMarkup(React.createElement(ServantsGroupPage, { page: pimpinan, data: { termYear: null, entries: [] } }));
  assert.match(empty, /data-testid="servants-empty"/);
  const index = renderToStaticMarkup(React.createElement(ServantsIndexPage, { data }));
  assert.match(index, /1 orang/);
  assert.match(renderToStaticMarkup(React.createElement(ServantsIndexPage, { data: { termYear: null, entries: [] } })), /data-testid="servants-empty"/);
});

test("the five group URLs sit under Tentang, the menu nests them, and the sitemap lists them", () => {
  assert.deepEqual(SERVANT_PAGES.map((page) => page.slug), ["pendeta", "pimpinan-jemaat", "majelis-jemaat", "departemen", "diakon", "diakones"]);
  assert.ok(SERVANT_PAGES.every((page) => page.href === `${SERVANTS_BASE}/${page.slug}`));
  const tentang = NAV_GROUPS.find((group) => group.id === "tentang");
  assert.deepEqual(tentang.links.map((link) => link.label), ["Tentang Kami", "Pelayan Jemaat", "Pelayanan", "Kontak"]);
  assert.equal(tentang.links[1].children.length, 6);
  const sitemap = read("app/sitemap.ts");
  assert.match(sitemap, /SERVANTS_BASE/);
  assert.match(sitemap, /SERVANT_PAGES\.map/);
  const route = read("app/(public)/tentang-kami/pelayan-jemaat/[kelompok]/page.tsx");
  assert.match(route, /dynamicParams = false/);
  assert.match(route, /generateStaticParams/);
});

test("saving or publishing servants refreshes the public pages", () => {
  const paths = [];
  triggerPublicRevalidation("church_assignments", { revalidateTag() {}, revalidatePath: (path, kind) => paths.push([path, kind]) });
  assert.ok(paths.some(([path, kind]) => path === "/tentang-kami/pelayan-jemaat" && kind === "layout"));
  assert.match(read("app/api/staff/servants/status/route.ts"), /triggerPublicRevalidation\("church_assignments"\)/);
});
