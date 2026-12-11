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
