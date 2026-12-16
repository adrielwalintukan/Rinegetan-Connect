import assert from "node:assert/strict";
import test from "node:test";
import { createWahaClient, WahaError } from "../src/lib/whatsapp/client.mjs";
import { eventGroupText, petugasText } from "../src/lib/whatsapp/messages.mjs";
import { groupByPhone, parseContacts } from "../src/lib/whatsapp/petugas.mjs";

test("eventGroupText: bold title, WITA date, venue, truncated summary, link", () => {
  const text = eventGroupText({ title: "KKR Desember", slug: "kkr-desember", starts_at: "2026-12-20T10:30:00Z", ends_at: null, all_day: false, venue: "Gereja", summary: "a".repeat(1200) });
  const lines = text.split("\n");
  assert.equal(lines[0], "*KKR Desember*");
  assert.equal(lines[1], "Minggu, 20 Desember 2026, 18.30 WITA");
  assert.ok(lines.includes("Tempat: Gereja"));
  assert.ok(text.endsWith("\n\nhttps://gmahkrinegetan.web.id/kegiatan/kkr-desember"));
  const summary = lines[lines.indexOf("Tempat: Gereja") + 2];
  assert.equal(summary.length, 1000);
  assert.ok(summary.endsWith("…"));
});

test("eventGroupText: all_day has no time", () => {
  const text = eventGroupText({ title: "T", slug: "t", starts_at: "2026-12-20T00:00:00Z", ends_at: null, all_day: true, venue: "G", summary: "" });
  assert.ok(!/WITA|\d\.\d\d/.test(text.split("\n")[1]));
  assert.match(text.split("\n")[1], /20 Desember 2026/);
});

test("petugasText joins roles and escapes the name", () => {
  assert.equal(petugasText({ name: "Adriel", roles: ["Renungan", "Doa"], kind: "ibadah", groupText: "X" }),
    "Shalom, Adriel. Anda bertugas sebagai *Renungan, Doa* pada ibadah ini.\n\nX");
  assert.ok(petugasText({ name: "*A*", roles: ["R"], kind: "kegiatan", groupText: "X" }).includes("*\u200bA*\u200b"));
});

test("parseContacts normalises, skips empty phones, rejects bad input", () => {
  const rows = parseContacts([{ role: "Doa", name: " Uji ", phone: "0812-3456-7890" }, { role: "Musik", name: "Kosong", phone: "" }]);
  assert.deepEqual(rows, [{ role: "Doa", name: "Uji", phone: "6281234567890@c.us", position: 0 }]);
  assert.throws(() => parseContacts([{ role: "Doa", name: "Uji", phone: "021555" }]), /Nomor WhatsApp tidak valid\./);
  assert.throws(() => parseContacts(Array.from({ length: 41 }, () => ({ role: "R", name: "N", phone: "" }))));
  assert.throws(() => parseContacts("x"));
  assert.deepEqual(parseContacts([{ role: "Doa", name: "", phone: "" }, { role: "", name: "", phone: "  " }]), []);
  assert.throws(() => parseContacts([{ role: "", name: "N", phone: "0812-3456-7890" }]));
  assert.equal(parseContacts([{ role: "R", name: "n".repeat(100), phone: "0812-3456-7890" }]).length, 1);
  assert.throws(() => parseContacts([{ role: "R", name: "n".repeat(101), phone: "0812-3456-7890" }])); // DB check is 1..100
});

test("groupByPhone merges roles per number, splits same names", () => {
  const out = groupByPhone([
    { id: "1", name: "Ani", role: "Doa", phone: "6281111111111@c.us" },
    { id: "2", name: "Ani B", role: "Musik", phone: "6281111111111@c.us" },
    { id: "3", name: "Ani", role: "Doa", phone: "6282222222222@c.us" },
  ]);
  assert.deepEqual(out, [
    { phone: "6281111111111@c.us", name: "Ani", roles: ["Doa", "Musik"], contactIds: ["1", "2"] },
    { phone: "6282222222222@c.us", name: "Ani", roles: ["Doa"], contactIds: ["3"] },
  ]);
});

test("client logout/start/qrImage", async () => {
  const calls = [];
  const client = createWahaClient({ url: "http://w/", apiKey: "k", fetchImpl: async (url, init) => {
    calls.push([url, init.method]);
    if (url.endsWith("/auth/qr?format=image")) return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } });
    return new Response("{}", { status: url.includes("fail") ? 500 : 201 });
  } });
  await client.logout();
  await client.start();
  const qr = await client.qrImage();
  assert.deepEqual(calls, [["http://w/api/sessions/default/logout", "POST"], ["http://w/api/sessions/default/start", "POST"], ["http://w/api/default/auth/qr?format=image", "GET"]]);
  assert.ok(Buffer.isBuffer(qr.data) && qr.data.length === 3);
  assert.equal(qr.mimetype, "image/png");
  const bad = createWahaClient({ url: "http://w", apiKey: "k", fetchImpl: async () => new Response("x", { status: 500 }) });
  await assert.rejects(() => bad.qrImage(), WahaError);
  await assert.rejects(() => bad.logout(), WahaError);
});
