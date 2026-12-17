import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { PAGE_SIZES, pageSlice } from "../src/lib/staff/pagination.mjs";

const load = tsxLoader();

test("pageSlice clamps and returns 0-based bounds", () => {
  assert.deepEqual(pageSlice(37, 1, 10), { page: 1, pages: 4, start: 0, end: 10 });
  assert.deepEqual(pageSlice(37, 4, 10), { page: 4, pages: 4, start: 30, end: 37 });
  assert.equal(pageSlice(37, 9, 10).page, 4);
  assert.deepEqual(pageSlice(0, 1, 10), { page: 1, pages: 1, start: 0, end: 0 });
  assert.equal(pageSlice(5, 1, 25).end, 5);
  assert.deepEqual(PAGE_SIZES, [10, 25, 50, 100]);
});

const render = (n) => {
  const { DataTable } = load("src/components/staff/DataTable.tsx");
  const rows = Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: `Baris ${i}` }));
  return renderToStaticMarkup(React.createElement(DataTable, {
    rows, rowKey: (r) => r.id, caption: "Daftar uji", empty: "Belum ada data uji",
    columns: [{ header: "Nama", cell: (r) => r.name }, { header: "Aksi", align: "right", cell: () => "Buka" }],
  }));
};

test("DataTable shows 10 rows of 12 with a pager and mobile labels", () => {
  const markup = render(12);
  const body = markup.split("<tbody")[1].split("</tbody>")[0];
  assert.equal((body.match(/<tr/g) || []).length, 10);
  assert.match(markup, /1–10 dari 12/);
  assert.match(markup, /<option value="100">/);
  assert.match(markup, /<caption class="sr-only">Daftar uji<\/caption>/);
  assert.match(body, /data-label="Aksi"/);
});

test("DataTable hides the pager for few rows and shows the empty text", () => {
  const few = render(3);
  assert.doesNotMatch(few, /dari/);
  assert.doesNotMatch(few, /<select/);
  assert.match(render(0), /Belum ada data uji/);
});

test("AuditLogViewer pages its logs through DataTable", async () => {
  const { createRequire } = await import("node:module");
  const { resolve } = await import("node:path");
  const require = createRequire(import.meta.url);
  const { AuditLogViewer } = tsxLoader()("src/components/staff/AuditLogViewer.tsx", {
    "@/lib/schedule-wita": require(resolve(process.cwd(), "src/lib/schedule-wita.mjs")),
  });
  const logs = Array.from({ length: 30 }, (_, i) => ({
    id: `l${i}`, action: "announcements.created", entity_type: "announcements", entity_id: `e${i}`,
    actor_id: null, changes: { title: `Judul ${i}` }, occurred_at: "2026-12-10T01:00:00Z",
  }));
  assert.match(renderToStaticMarkup(React.createElement(AuditLogViewer, { logs })), /1–10 dari 30/);
});

test("ContentTable and WhatsAppManager use DataTable", async () => {
  const { readFileSync } = await import("node:fs");
  const src = (f) => readFileSync(new URL(`../src/components/staff/${f}`, import.meta.url), "utf8");
  assert.match(src("ContentTable.tsx"), /<DataTable/);
  assert.match(src("ContentTable.tsx"), /resetKey=/);
  assert.match(src("StaffDashboard.tsx"), /resetKey=\{`[^`]*currentFilter[^`]*searchQuery/);
  assert.match(src("WhatsAppManager.tsx"), /<DataTable/);
  assert.equal((src("WhatsAppManager.tsx").match(/<DataTable/g) || []).length, 2);
});
