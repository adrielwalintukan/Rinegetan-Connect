import assert from "node:assert/strict";
import test from "node:test";
import {
  SMALL_GROUPS, homeAgenda, leadRoles, normalizeWorshipForm, otherRoles, serviceTitle, smallGroupSuggestions, whatsappText,
} from "../src/lib/worship/services.mjs";

const now = new Date("2026-12-02T03:00:00Z");
// Synthetic people only.
const sabat = {
  id: "s1", service_type: "sabat", service_date: "2026-12-05", start_time: "08:30:00", end_time: "12:00:00", location: "Gereja",
  status: "published", notes: "Acara Khotbah oleh Pemuda",
  roles: [
    { section: "Acara Rumah Tangga", role: "Keluarga", names: ["Kel. Contoh"] },
    { section: "Acara Sekolah Sabat", role: "Petugas", names: ["Sdr. Contoh A"] },
    { section: "Acara Khotbah", role: "Khotbah", names: [] },
  ],
};
const care = { ...sabat, id: "k1", service_date: "2026-12-04", start_time: "19:00:00", service_type: "kelompok_kecil", small_group: "Israel", notes: null, roles: [] };

test("Kelompok Kecil carries its group name in the title and WhatsApp text", () => {
  assert.equal(serviceTitle(care), "Kelompok Kecil Israel");
  assert.equal(serviceTitle({ ...care, small_group: null }), "Kelompok Kecil (Care Group)");
  assert.equal(serviceTitle(sabat), "Ibadah Sabat", "other types ignore small_group");
  assert.match(whatsappText(care), /Kelompok Kecil Israel/i);
});

test("group suggestions start with the owner's list and add names saved before, without duplicates", () => {
  assert.deepEqual(SMALL_GROUPS, ["Yakub", "Israel", "Abigail", "Debora", "Maranatha", "Imanuel"]);
  const list = smallGroupSuggestions([{ ...care, small_group: "Betania" }, { ...care, small_group: "israel" }, sabat]);
  assert.deepEqual(list, [...SMALL_GROUPS, "Betania"]);
});

test("the form keeps a typed group only for Kelompok Kecil, tidied and capped", () => {
  const base = { service_type: "kelompok_kecil", service_date: "2026-12-04", start_time: "19:00", location: "Rumah", roles: [] };
  assert.equal(normalizeWorshipForm({ ...base, small_group: "  Betania   Baru " }).small_group, "Betania Baru");
  assert.equal(normalizeWorshipForm({ ...base, small_group: "   " }).small_group, null);
  assert.equal(normalizeWorshipForm({ ...base, small_group: "x".repeat(80) }).small_group.length, 60);
  assert.equal(normalizeWorshipForm({ ...base, service_type: "sabat", small_group: "Israel" }).small_group, null);
  assert.equal(normalizeWorshipForm({ ...base, flyer_asset_id: "abc" }).flyer_asset_id, "abc");
  assert.equal(normalizeWorshipForm({ ...base, flyer_asset_id: "" }).flyer_asset_id, null);
});

test("a Sabbath without a preacher shows no stand-in people, and the full list never repeats the lead", () => {
  assert.deepEqual(leadRoles(sabat), [], "no fallback to the first two filled roles");
  assert.deepEqual(otherRoles(sabat).map((role) => role.role), ["Keluarga", "Petugas"]);
  const preached = { ...sabat, roles: [...sabat.roles.slice(0, 2), { section: "Acara Khotbah", role: "Khotbah", names: ["Pdt. Contoh"] }] };
  assert.deepEqual(leadRoles(preached).map((role) => role.role), ["Khotbah"]);
  assert.deepEqual(otherRoles(preached).map((role) => role.role), ["Keluarga", "Petugas"], "Khotbah is not listed twice");
});

test("home agenda cards link to their page, show the preacher or the notes, and carry the flyer", () => {
  const items = homeAgenda(
    [{ id: "e1", slug: "baksos-desa", title: "Baksos", starts_at: "2026-12-06T01:00:00Z", ends_at: "2026-12-06T04:00:00Z" }],
    [{ ...sabat, flyer_url: "https://example.test/flyer.jpg" }, care],
    now,
  );
  const [first, second, third] = items;
  assert.equal(first.title, "Kelompok Kecil Israel");
  assert.equal(first.href, "/kegiatan#ibadah-k1");
  assert.equal(second.summary, "Acara Khotbah oleh Pemuda", "no preacher: the notes stand in, not Keluarga/Petugas");
  assert.equal(second.image_url, "https://example.test/flyer.jpg");
  assert.equal(third.href, "/kegiatan/baksos-desa");
});

import { formatEventWita, getPublicMediaAssets, getPublishedEventBySlug, getPublishedEvents } from "../src/lib/public/queries.mjs";

test("event times: one day stays as before; several days show both dates", () => {
  assert.deepEqual(formatEventWita("2026-12-16T01:00:00Z", "2026-12-16T04:00:00Z"), { date: "Rab, 16 Des 2026", time: "09.00 – 12.00 WITA" });
  assert.deepEqual(formatEventWita("2026-12-16T01:00:00Z", "2026-12-18T01:00:00Z"), {
    date: "Rab, 16 Des – Jum, 18 Des 2026",
    time: "16 Des 09.00 – 18 Des 09.00 WITA",
  });
  assert.deepEqual(formatEventWita("2026-12-30T01:00:00Z", "2027-01-02T01:00:00Z").date, "Rab, 30 Des 2026 – Sab, 2 Jan 2027");
  // 23.00 WITA to 01.00 WITA next day is two calendar days in WITA.
  assert.equal(formatEventWita("2026-12-16T15:00:00Z", "2026-12-16T17:00:00Z").time, "16 Des 23.00 – 17 Des 01.00 WITA");
});

/** Records every filter call; resolves to `result`. */
function fakeClient(result) {
  const calls = [];
  const chain = new Proxy({}, {
    get(_, name) {
      if (name === "then") return (resolve) => resolve(result);
      return (...args) => { calls.push([name, ...args]); return chain; };
    },
  });
  return { calls, client: { from: (table) => { calls.push(["from", table]); return chain; } } };
}

test("the public gallery leaves out assets that are not shown in the gallery", async () => {
  const { calls, client } = fakeClient({ data: [], error: null });
  await getPublicMediaAssets({}, client);
  assert.ok(calls.some(([name, column, value]) => name === "eq" && column === "show_in_gallery" && value === true));
});

test("/kegiatan lists only events that have not ended; an event without an end leaves after it starts", async () => {
  const now = new Date("2026-12-16T02:00:00Z"); // Rabu 16 Des 2026, 10.00 WITA
  const rows = [
    { id: "e1", title: "Sabat Perjamuan Kudus", status: "published", starts_at: "2026-12-12T01:00:00Z", ends_at: "2026-12-12T04:00:00Z" },
    { id: "e2", title: "Bible Camp", status: "published", starts_at: "2026-12-16T01:00:00Z", ends_at: "2026-12-20T01:00:00Z" },
    { id: "e3", title: "Rapat tanpa akhir", status: "published", starts_at: "2026-12-15T01:00:00Z", ends_at: null },
    { id: "e4", title: "Natal", status: "published", starts_at: "2026-12-26T01:00:00Z", ends_at: null },
  ];
  const { client } = fakeClient({ data: rows, error: null });
  const events = await getPublishedEvents(client, now);
  assert.deepEqual(events.map((e) => e.title), ["Bible Camp", "Natal"]);
});

test("an event page loads only a published event by slug, with its flyer", async () => {
  const row = { id: "e1", slug: "kemah", title: "Kemah", status: "published", starts_at: "2026-12-16T01:00:00Z", ends_at: "2026-12-18T01:00:00Z", cover_asset_id: "a1" };
  const { calls, client } = fakeClient({ data: row, error: null });
  const event = await getPublishedEventBySlug("kemah", client);
  assert.ok(calls.some(([name, column, value]) => name === "eq" && column === "slug" && value === "kemah"));
  assert.ok(calls.some(([name, column, value]) => name === "eq" && column === "status" && value === "published"));
  assert.equal(event.title, "Kemah");
  assert.equal(event.date, "Rab, 16 Des – Jum, 18 Des 2026");
  const missing = fakeClient({ data: null, error: null });
  assert.equal(await getPublishedEventBySlug("tidak-ada", missing.client), null);
  assert.equal(await getPublishedEventBySlug("", missing.client), null, "an empty slug never queries");
});
