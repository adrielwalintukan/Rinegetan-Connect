// frontend/tests/p8-003-pengingat-otomatis.test.mjs
// Synthetic data only.
import assert from "node:assert/strict";
import test from "node:test";
import { AUTO_DEDUPE_MS, addDays, runAutoReminders, witaDate } from "../src/lib/whatsapp/auto-reminder.mjs";
import { sendGroupPost } from "../src/lib/whatsapp/group-post.mjs";
import { eventGroupText, petugasText, reminderText, worshipGroupText } from "../src/lib/whatsapp/messages.mjs";

const NOW = new Date("2026-12-17T22:00:00Z"); // 06.00 WITA on 2026-12-18
const EVENT = { id: "e-1", title: "Kegiatan Uji", slug: "kegiatan-uji", summary: "Ringkasan.", starts_at: "2026-12-19T01:00:00Z", ends_at: null, all_day: false, venue: "Gereja", status: "published", cover_asset_id: null, auto_reminder: true };
const WORSHIP = { id: "w-1", status: "published", service_type: "sabat", service_date: "2026-12-19", start_time: "09:00", location: "Gereja", roles: [], auto_reminder: true };
const contactsOf = (prefix) => [
  { id: `${prefix}-1`, name: "Petugas Satu", role: "Pembaca", phone: "6281200000001@c.us" },
  { id: `${prefix}-2`, name: "Petugas Satu", role: "Doa", phone: "6281200000001@c.us" },
  { id: `${prefix}-3`, name: "Petugas Dua", role: "Musik", phone: "6281200000002@c.us" },
];

function fakeAdmin({ events = [EVENT], worship = [WORSHIP], dedupe = {} } = {}) {
  const inserts = [], queries = [];
  const sources = { events, worship_services: worship };
  return {
    inserts, queries,
    from(table) {
      const ops = [];
      queries.push({ table, ops });
      const chain = new Proxy({}, { get: (_, op) => {
        if (op === "then") return (res) => {
          const eq = (col) => ops.find(([o, c]) => o === "eq" && c === col)?.[2];
          if (table === "whatsapp_settings") return res({ data: { group_chat_id: "1@g.us" }, error: null });
          if (table === "kontak_petugas") return res({ data: contactsOf(eq("event_id") ?? eq("worship_service_id")), error: null });
          if (table === "whatsapp_messages") return res({ data: ops.some(([o]) => o === "is") ? dedupe[eq("source_id")] ?? [] : [], error: null });
          const rows = sources[table];
          return res({ data: ops.some(([o]) => o === "maybeSingle") ? rows.find((r) => r.id === eq("id")) ?? null : rows, error: null });
        };
        return (...args) => { ops.push([op, ...args]); if (op === "insert") inserts.push(args[0]); return chain; };
      } });
      return chain;
    },
  };
}
const fakeWaha = (failFirstGroup = false) => {
  const sent = [];
  let groups = 0;
  return { sent, sendText: async (chat, text) => { if (chat.endsWith("@g.us") && failFirstGroup && groups++ === 0) throw new Error("WAHA down"); sent.push([chat, text]); }, sendImage: async () => { throw new Error("no flyer expected"); } };
};
const filtersOf = (admin, table) => admin.queries.filter((q) => q.table === table && !q.ops.some(([o]) => o === "maybeSingle")).map((q) => q.ops.filter(([o]) => ["eq", "gte", "lt"].includes(o)));

test("witaDate and addDays", () => {
  assert.equal(witaDate(new Date("2026-12-17T22:00:00Z")), "2026-12-18");
  assert.equal(witaDate(new Date("2026-12-17T15:59:00Z")), "2026-12-17");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("sends group reminder and one private reminder per phone, logged as system", async () => {
  const admin = fakeAdmin(), waha = fakeWaha();
  const result = await runAutoReminders(admin, waha, NOW);
  assert.deepEqual(result, { due: 2, sent: 2, failed: 0, skipped: 0, petugas: { sent: 4, failed: 0 } });
  assert.deepEqual(filtersOf(admin, "events")[0], [["eq", "status", "published"], ["eq", "auto_reminder", true], ["gte", "starts_at", "2026-12-19T00:00:00+08:00"], ["lt", "starts_at", "2026-12-20T00:00:00+08:00"]]);
  assert.deepEqual(filtersOf(admin, "worship_services")[0], [["eq", "status", "published"], ["eq", "auto_reminder", true], ["eq", "service_date", "2026-12-19"]]);
  const groups = waha.sent.filter(([c]) => c === "1@g.us").map(([, t]) => t);
  assert.deepEqual(groups, [reminderText(worshipGroupText(WORSHIP)), reminderText(eventGroupText(EVENT))]);
  const privates = waha.sent.filter(([c]) => c.endsWith("@c.us"));
  assert.equal(privates.length, 4);
  for (const [base, kind] of [[worshipGroupText(WORSHIP), "ibadah"], [eventGroupText(EVENT), "kegiatan"]]) {
    assert.ok(privates.some(([c, t]) => c === "6281200000001@c.us" && t === petugasText({ name: "Petugas Satu", roles: ["Pembaca", "Doa"], kind, groupText: base, reminder: true })));
    assert.ok(privates.some(([c, t]) => c === "6281200000002@c.us" && t === petugasText({ name: "Petugas Dua", roles: ["Musik"], kind, groupText: base, reminder: true })));
  }
  assert.ok(admin.inserts.length >= 6 && admin.inserts.every((i) => i.sent_by === null));
});

test("a source already auto-sent in the dedupe window is skipped", async () => {
  const admin = fakeAdmin({ dedupe: { "w-1": [{ id: "log-1" }] } }), waha = fakeWaha();
  const result = await runAutoReminders(admin, waha, NOW);
  assert.deepEqual(result, { due: 2, sent: 1, failed: 0, skipped: 1, petugas: { sent: 2, failed: 0 } });
  assert.ok(waha.sent.every(([, t]) => !t.includes(worshipGroupText(WORSHIP))));
  const lookup = admin.queries.find((q) => q.table === "whatsapp_messages" && q.ops.some(([o]) => o === "is"));
  assert.deepEqual(lookup.ops.filter(([o]) => ["eq", "is", "gte"].includes(o)).slice(0, 5), [
    ["eq", "kind", "group_post"], ["eq", "source_table", "worship_services"], ["eq", "source_id", "w-1"], ["is", "sent_by", null],
    ["gte", "created_at", new Date(NOW.getTime() - AUTO_DEDUPE_MS).toISOString()],
  ]);
});

test("one failing source does not stop the next", async () => {
  const waha = fakeWaha(true);
  const result = await runAutoReminders(fakeAdmin(), waha, NOW);
  assert.deepEqual(result, { due: 2, sent: 1, failed: 1, skipped: 0, petugas: { sent: 2, failed: 0 } });
});

test("nothing due sends nothing", async () => {
  const waha = fakeWaha();
  const result = await runAutoReminders(fakeAdmin({ events: [], worship: [] }), waha, NOW);
  assert.deepEqual(result, { due: 0, sent: 0, failed: 0, skipped: 0, petugas: { sent: 0, failed: 0 } });
  assert.equal(waha.sent.length, 0);
});

test('sendGroupPost with "all" reaches every phone; without contacts stays group-only', async () => {
  const waha = fakeWaha();
  const all = await sendGroupPost(fakeAdmin(), waha, "events", "e-1", "user-1", "all", "pengingat");
  assert.deepEqual(all.petugas, { sent: 2, failed: 0 });
  const waha2 = fakeWaha();
  const none = await sendGroupPost(fakeAdmin(), waha2, "events", "e-1", "user-1");
  assert.deepEqual(none.petugas, { sent: 0, failed: 0 });
  assert.equal(waha2.sent.length, 1);
});
