import assert from "node:assert/strict";
import test from "node:test";
import { PublicInputError } from "../src/lib/api/errors.mjs";
import {
  announcementGroupText, normalizePhone, staffNotificationText, worshipGroupText,
} from "../src/lib/whatsapp/messages.mjs";

const created_at = "2026-12-11T03:00:00.000Z";
const CLOSING = "Mohon hapus pesan ini setelah ditindaklanjuti.";

test("normalizePhone accepts Indonesian formats", () => {
  for (const raw of ["0812-3456-7890", "+62 812 3456 7890", "6281234567890", "0812.3456.7890"]) {
    assert.equal(normalizePhone(raw), "6281234567890@c.us");
  }
});

test("normalizePhone rejects invalid numbers", () => {
  for (const raw of ["12345", "+1 415 555 0100", ""]) {
    assert.throws(() => normalizePhone(raw), (e) => e instanceof PublicInputError && e.message === "Nomor WhatsApp tidak valid.");
  }
});

test("prayer notification", () => {
  const text = staffNotificationText("prayer_requests", { name: null, contact: null, request: "Doakan *kesehatan*", wants_contact: false, created_at });
  assert.match(text, /Nama: Anonim/);
  assert.match(text, /Kontak: -/);
  assert.match(text, /Ingin dihubungi: Tidak/);
  assert.ok(!text.includes("*kesehatan*"));
  assert.ok(text.includes("*\u200bkesehatan*\u200b"));
  assert.ok(text.trimEnd().endsWith(CLOSING));
  assert.match(text, /https:\/\/gmahkrinegetan\.web\.id\/staff\?tab=prayer/);
});

test("visit and interest notifications", () => {
  const visit = staffNotificationText("visitor_submissions", { name: "Pdt. Contoh", contact: "081234567890", visit_date: "2026-12-20", party_size: 3, message: "", created_at });
  assert.match(visit, /Tanggal kunjungan/);
  assert.match(visit, /Jumlah orang: 3/);
  assert.match(visit, /\?tab=visit/);
  const bare = staffNotificationText("visitor_submissions", { name: "Contoh", contact: "081234567890", visit_date: null, party_size: null, message: "", created_at });
  assert.ok(!bare.includes("Tanggal kunjungan") && !bare.includes("Jumlah orang"));
  const interest = staffNotificationText("study_interest_leads", { name: "Contoh", contact: "081234567890", message: "Mau belajar", created_at });
  assert.match(interest, /\?tab=interest/);
  assert.ok(interest.trimEnd().endsWith(CLOSING));
});

test("announcementGroupText strips html", () => {
  const text = announcementGroupText({ title: "Rapat", body: "<p>Isi</p>" });
  assert.match(text, /\*Rapat\*/);
  assert.match(text, /Isi/);
  assert.ok(!/<\/?p>/.test(text));
  assert.match(text, /https:\/\/gmahkrinegetan\.web\.id/);
  assert.match(announcementGroupText({ title: "R", summary: "Ringkas", body: "<p>Panjang</p>" }), /Ringkas/);
});

test("worshipGroupText appends schedule link", () => {
  const text = worshipGroupText({ service_type: "sabat", service_date: "2026-12-12", start_time: "09:00", location: "Gereja", roles: [] });
  assert.ok(text.endsWith("\n\nhttps://gmahkrinegetan.web.id/kegiatan"));
});

test("congregation text is capped before escaping", () => {
  const long = "*".repeat(3000);
  const text = staffNotificationText("prayer_requests", { name: "N".repeat(500), contact: "", request: long, wants_contact: false, created_at });
  assert.ok(!text.includes("N".repeat(101)));
  assert.equal(text.split("*\u200b").length - 1, 2000); // every kept star keeps its ZWSP
  const visit = staffNotificationText("visitor_submissions", { name: "N", contact: "c", message: "x".repeat(1500), created_at });
  assert.ok(!visit.includes("x".repeat(1001)) && visit.includes("x".repeat(1000)));
});

test("announcement text is capped at 1000 with ellipsis", () => {
  const text = announcementGroupText({ title: "T", body: "<p>" + "a".repeat(2000) + "</p>" });
  assert.ok(text.includes("a".repeat(999) + "\u2026") && !text.includes("a".repeat(1000)));
});

test("announcement html: block tags become newlines and entities decode", () => {
  assert.match(announcementGroupText({ title: "T", body: "<p>A</p><p>B</p>" }), /A\nB/);
  assert.match(announcementGroupText({ title: "T", body: "a<br>b" }), /a\nb/);
  assert.match(announcementGroupText({ title: "T", body: "<p>Doa &amp; Puasa &lt;3 &quot;x&quot; it&#39;s&nbsp;ok</p>" }), /Doa & Puasa <3 "x" it's ok/);
});

test("title is escaped, invalid date shows dash, blank lines collapse", () => {
  assert.ok(announcementGroupText({ title: "A*B", body: "x" }).startsWith("*A*\u200bB*"));
  assert.match(staffNotificationText("study_interest_leads", { name: "N", contact: "c", message: "", created_at: "bogus" }), /Diterima: -/);
  assert.ok(!/\n\n\n/.test(staffNotificationText("study_interest_leads", { name: "N", contact: "c", message: "a\n \n\n\n b", created_at })));
});
