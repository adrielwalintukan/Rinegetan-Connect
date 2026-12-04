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
