// Synthetic data only.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { sanitizeSavePayload } from "../src/lib/staff/content-mutations.mjs";
import { groupPostPreview } from "../src/lib/whatsapp/group-post.mjs";
import { addDays, witaDate } from "../src/lib/whatsapp/auto-reminder.mjs";

const LABEL = "Kirim pengingat otomatis (H-1 pagi)";
const load = tsxLoader({ "@/components/ui/modal": { Modal: ({ children }) => children, MODAL_BACKDROP: "" } });
const stub = () => {};

test("sanitizeSavePayload keeps a boolean auto_reminder for events and worship_services only", () => {
  for (const table of ["events", "worship_services"]) {
    assert.equal(sanitizeSavePayload(table, { title: "x", auto_reminder: true }).auto_reminder, true);
    assert.throws(() => sanitizeSavePayload(table, { title: "x", auto_reminder: "ya" }), { message: "Pilihan pengingat otomatis tidak valid." });
  }
  assert.ok(!("auto_reminder" in sanitizeSavePayload("announcements", { title: "x", auto_reminder: true })));
});

// Chainable fake: each table resolves to one canned result.
const fakeAdmin = (row, last = []) => ({
  storage: {},
  from: (table) => {
    const chain = new Proxy({}, { get: (_, op) => op === "then"
      ? (res) => res({ data: table === "whatsapp_messages" ? last : table === "profiles" ? { display_name: "Nama Uji" } : table === "kontak_petugas" ? [] : row, error: null })
      : () => chain });
    return chain;
  },
});
const today = witaDate(new Date());
const tomorrow = addDays(today, 1);
const worship = (extra) => ({ id: "w-1", status: "published", service_type: "sabat", service_date: addDays(today, 2), start_time: "09:00", location: "Gereja", roles: [], auto_reminder: true, ...extra });

test("groupPostPreview reports the H-1 date only when a future event opted in", async () => {
  assert.deepEqual((await groupPostPreview(fakeAdmin(worship()), "worship_services", "w-1")).autoReminder, { date: tomorrow });
  assert.equal((await groupPostPreview(fakeAdmin(worship({ auto_reminder: false })), "worship_services", "w-1")).autoReminder, null);
  assert.equal((await groupPostPreview(fakeAdmin(worship({ service_date: today })), "worship_services", "w-1")).autoReminder, null);
  assert.equal((await groupPostPreview(fakeAdmin(worship({ service_date: tomorrow })), "worship_services", "w-1")).autoReminder, null);
  const evt = { id: "e-1", title: "Kegiatan Uji", slug: "k", summary: null, status: "published", all_day: false, venue: null, cover_asset_id: null, ends_at: null, auto_reminder: true };
  const future = await groupPostPreview(fakeAdmin({ ...evt, starts_at: `${addDays(today, 3)}T02:00:00Z` }), "events", "e-1");
  assert.deepEqual(future.autoReminder, { date: addDays(today, 2) });
  const soon = await groupPostPreview(fakeAdmin({ ...evt, starts_at: `${tomorrow}T02:00:00Z` }), "events", "e-1");
  assert.equal(soon.autoReminder, null);
  const ann = await groupPostPreview(fakeAdmin({ id: "a-1", title: "x", summary: "y", body: null, status: "published", cover_asset_id: null, auto_reminder: true }), "announcements", "a-1");
  assert.ok(!ann.autoReminder);
});

test("a log without sent_by is shown as Sistem", async () => {
  const p = await groupPostPreview(fakeAdmin(worship(), [{ created_at: "2026-12-10T01:00:00Z", sent_by: null }]), "worship_services", "w-1");
  assert.equal(p.last.sent_by_name, "Sistem");
});

test("worship and event forms offer the unticked reminder box; announcements do not", () => {
  const { WorshipServiceDialog } = load("src/components/staff/WorshipServiceDialog.tsx");
  const { ContentMutationDialog } = load("src/components/staff/ContentMutationDialog.tsx");
  const box = (markup) => markup.match(/<input[^>]*name="auto_reminder"[^>]*>/)?.[0];
  const w = renderToStaticMarkup(React.createElement(WorshipServiceDialog, { isOpen: true, initialData: null, defaultTimes: {}, isSaving: false, onClose: stub, onSave: stub }));
  assert.ok(w.includes(LABEL));
  assert.doesNotMatch(box(w), /checked/);
  const dialog = (entityType) => renderToStaticMarkup(React.createElement(ContentMutationDialog, { isOpen: true, entityType, isSaving: false, onClose: stub, onSave: stub }));
  const e = dialog("events");
  assert.ok(e.includes(LABEL));
  assert.doesNotMatch(box(e), /checked/);
  assert.ok(!dialog("announcements").includes(LABEL));
});

test("GroupPostDialog shows when the automatic reminder is scheduled", () => {
  const { GroupPostDialog } = load("src/components/staff/GroupPostDialog.tsx");
  const data = { preview: "p", reminderPreview: "r", hasImage: false, last: null, autoReminder: { date: "2026-12-19" } };
  const markup = renderToStaticMarkup(React.createElement(GroupPostDialog, { source: { table: "events", id: "e-1", title: "T" }, onClose: stub, onNotification: stub, initialData: data }));
  assert.ok(markup.includes("Pengingat otomatis terjadwal: Sabtu, 19 Desember 2026, sekitar 06.00 WITA."));
});
