import assert from "node:assert/strict";
import test from "node:test";
import { notifyStaff } from "../src/lib/whatsapp/notify.mjs";
import { WahaError } from "../src/lib/whatsapp/client.mjs";

const row = { id: "11111111-1111-1111-1111-111111111111", name: "Ibu A", contact: "-", request: "SECRET-PRAYER-TEXT", wants_contact: false, created_at: "2026-12-11T00:00:00Z" };
const recipients = [{ id: "r1", phone: "6281@c.us" }, { id: "r2", phone: "6282@c.us" }];

function adminFor({ data = recipients, error = null } = {}) {
  const inserts = [], filters = [];
  const query = { select: () => query, eq: (k, v) => (filters.push([k, v]), query), then: (res) => res({ data, error }) };
  return { inserts, filters, queried: [],
    from(t) { this.queried.push(t); return t === "whatsapp_messages" ? { insert: async (r) => (inserts.push(r), { error: null }) } : query; } };
}

test("sends one message per opted-in active recipient and logs without content", async () => {
  const admin = adminFor(), sent = [];
  const r = await notifyStaff(admin, "prayer_requests", row, { waha: { sendText: async (c, t) => sent.push([c, t]) } });
  assert.deepEqual(r, { sent: 2, failed: 0 });
  assert.deepEqual(admin.filters, [["active", true], ["notify_prayer", true]]);
  assert.equal(sent.length, 2);
  assert.equal(admin.inserts[0].kind, "staff_notification");
  assert.equal(admin.inserts[0].source_table, "prayer_requests");
  assert.equal(admin.inserts[0].source_id, row.id);
  assert.equal(admin.inserts[0].recipient_id, "r1");
  assert.equal(admin.inserts[0].status, "sent");
  assert.ok(!JSON.stringify(admin.inserts).includes("SECRET-PRAYER-TEXT"));
});

test("a failed send is logged (error <= 200) and the next recipient is still sent, sequentially", async () => {
  const admin = adminFor(); let busy = false, calls = 0;
  const waha = { sendText: async () => {
    assert.ok(!busy); busy = true; await new Promise((r) => setTimeout(r, 5)); busy = false;
    if (calls++ === 0) throw new WahaError("x".repeat(500), 500);
  } };
  const r = await notifyStaff(admin, "prayer_requests", row, { waha });
  assert.deepEqual(r, { sent: 1, failed: 1 });
  assert.equal(admin.inserts[0].status, "failed");
  assert.ok(admin.inserts[0].error.length <= 200);
  assert.equal(admin.inserts[1].status, "sent");
});

test("unconfigured WAHA does nothing and queries nothing", async () => {
  const admin = adminFor();
  assert.deepEqual(await notifyStaff(admin, "prayer_requests", row, { waha: null }), { sent: 0, failed: 0 });
  assert.deepEqual(admin.queried, []);
});

test("recipient read failure resolves without throwing", async () => {
  const admin = adminFor({ data: null, error: { message: "boom" } });
  assert.deepEqual(await notifyStaff(admin, "visitor_submissions", row, { waha: { sendText: async () => {} } }), { sent: 0, failed: 0 });
});

test("after a network failure the rest are logged failed without calling WAHA again", async () => {
  const admin = adminFor({ data: [...recipients, { id: "r3", phone: "6283@c.us" }] }); let calls = 0;
  const waha = { sendText: async () => { calls++; throw new WahaError("timeout", null); } };
  const r = await notifyStaff(admin, "prayer_requests", row, { waha });
  assert.equal(calls, 1);
  assert.deepEqual(r, { sent: 0, failed: 3 });
  assert.deepEqual(admin.inserts.map((i) => i.status), ["failed", "failed", "failed"]);
  assert.equal(admin.inserts[2].error, "WAHA tidak terjangkau");
});
