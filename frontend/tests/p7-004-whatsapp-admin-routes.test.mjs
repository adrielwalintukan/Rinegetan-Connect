// frontend/tests/p7-004-whatsapp-admin-routes.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTypeScript } from "./helpers/load-typescript.mjs";

const G = Symbol.for("p7-004");
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const modules = {
  "@/lib/forms/pastoral-admin": new URL("../src/lib/forms/pastoral-admin.mjs", import.meta.url).href,
  "@/lib/supabase/server": dataUrl(`export const createServerSupabaseClient = async () => globalThis[Symbol.for("p7-004")].client;`),
  "@/lib/staff/server": dataUrl(`export const requirePermission = async (_client, code) => { globalThis[Symbol.for("p7-004")].asked = code; const s = globalThis[Symbol.for("p7-004")]; if (s.deny) { const e = new Error(s.deny); e.name = "StaffAccessError"; e.code = s.deny; throw e; } return { user: { id: "admin-1" }, permissions: s.permissions ?? ["pastoral.minat", "pastoral.doa", "pastoral.kunjungan"] }; };`),
  "@/lib/whatsapp/client": dataUrl(`export const wahaFromEnv = () => globalThis[Symbol.for("p7-004")].waha;`),
  "@/lib/whatsapp/admin": new URL("../src/lib/whatsapp/admin.mjs", import.meta.url).href,
};
const dir = "src/app/api/staff/whatsapp";
const routes = {
  pastoral: await loadTypeScript(`${dir}/pastoral/route.ts`, modules),
  status: await loadTypeScript(`${dir}/status/route.ts`, modules),
  groups: await loadTypeScript(`${dir}/groups/route.ts`, modules),
  settings: await loadTypeScript(`${dir}/settings/route.ts`, modules),
  recipients: await loadTypeScript(`${dir}/recipients/route.ts`, modules),
  recipient: await loadTypeScript(`${dir}/recipients/[id]/route.ts`, modules),
  test: await loadTypeScript(`${dir}/test/route.ts`, modules),
  retry: await loadTypeScript(`${dir}/retry/route.ts`, modules),
};

// Minimal chainable Supabase stand-in: every query resolves to the table's canned result and is recorded.
function clientFor(results = {}) {
  const calls = [];
  const client = { calls, from(table) {
    const q = { table, ops: [] };
    const chain = new Proxy({}, { get: (_, op) => {
      if (op === "then") return (res) => res(results[table]?.(q) ?? { data: [], error: null });
      return (...args) => { q.ops.push([op, ...args]); if (op === "insert" || op === "update" || op === "delete") calls.push(q); return chain; };
    } });
    return chain;
  } };
  return client;
}
const ok = (data) => () => ({ data, error: null });
function setup({ deny = null, waha = null, client = clientFor() } = {}) {
  globalThis[G] = { deny, waha, client };
  return client;
}
const req = (body, type = "application/json", method = "POST") => new Request("http://127.0.0.1/api/x", { method, headers: { "content-type": type }, body: JSON.stringify(body) });
const ctx = { params: Promise.resolve({ id: "r-1" }) };
const call = (name) => ({
  pastoral: () => routes.pastoral.POST(req({ table: "prayer_requests", id: "x" })),
  status: () => routes.status.GET(), groups: () => routes.groups.GET(),
  settings: () => routes.settings.POST(req({ group_chat_id: "1@g.us", group_name: "Staf" })),
  recipients: () => routes.recipients.POST(req({ name: "A", phone: "0812-3456-7890" })),
  patch: () => routes.recipient.PATCH(req({ active: false }, "application/json", "PATCH"), ctx),
  delete: () => routes.recipient.DELETE(new Request("http://127.0.0.1/x", { method: "DELETE" }), ctx),
  test: () => routes.test.POST(req({ recipient_id: "r-1" })), retry: () => routes.retry.POST(req({ message_id: "m-1" })),
})[name]();

test("editor gets 403 and anonymous 401 on every route; non-JSON bodies get 415 before auth", async () => {
  for (const name of ["pastoral", "status", "groups", "settings", "recipients", "patch", "delete", "test", "retry"]) {
    setup({ deny: "not_admin" }); assert.equal((await call(name)).status, 403, name);
    setup({ deny: "not_authenticated" }); assert.equal((await call(name)).status, 401, name);
  }
  setup({ deny: "not_authenticated" });
  assert.equal((await routes.recipients.POST(req({}, "text/plain"))).status, 415);
});

test("recipients POST stores a normalized phone; a bad number gets 400", async () => {
  const client = setup({ client: clientFor({ whatsapp_recipients: ok({ id: "r-1" }) }) });
  const res = await routes.recipients.POST(req({ name: " Ani ", phone: "0812-3456-7890", notify_prayer: true }));
  assert.equal(res.status, 200); assert.equal((await res.json()).success, true);
  const row = client.calls[0].ops.find((o) => o[0] === "insert")[1];
  assert.deepEqual(row, { name: "Ani", phone: "6281234567890@c.us", notify_prayer: true, notify_visit: false, notify_study_interest: false });
  const bad = await routes.recipients.POST(req({ name: "Ani", phone: "123" }));
  assert.equal(bad.status, 400); assert.equal((await bad.json()).error, "Nomor WhatsApp tidak valid.");
});

test("status: WAHA error is UNREACHABLE (200), no env is NOT_CONFIGURED", async () => {
  setup({ waha: { sessionStatus: async () => { throw new Error("http://secret-host down"); } } });
  const res = await routes.status.GET();
  assert.equal(res.status, 200); assert.deepEqual(await res.json(), { configured: true, status: "UNREACHABLE", me: null, group_needs_reselect: false });
  setup();
  assert.deepEqual(await (await routes.status.GET()).json(), { configured: false, status: "NOT_CONFIGURED", me: null, group_needs_reselect: false });
  setup({ waha: { sessionStatus: async () => ({ status: "WORKING", me: "6281@c.us" }) } });
  assert.equal((await (await routes.status.GET()).json()).status, "WORKING");
});

test("settings requires a @g.us id and records the admin as updater", async () => {
  setup();
  assert.equal((await routes.settings.POST(req({ group_chat_id: "6281@c.us", group_name: "x" }))).status, 400);
  const client = setup({ client: clientFor({ whatsapp_settings: ok([{ id: 1 }]) }) });
  assert.equal((await call("settings")).status, 200);
  const update = client.calls[0].ops.find((o) => o[0] === "update")[1];
  assert.equal(update.updated_by, "admin-1"); assert.equal(update.group_chat_id, "1@g.us");
});

test("groups lists WAHA groups; unconfigured is 503", async () => {
  setup({ waha: { listGroups: async () => [{ id: "1@g.us", name: "Staf" }] } });
  assert.deepEqual(await (await call("groups")).json(), { groups: [{ id: "1@g.us", name: "Staf" }] });
  setup(); assert.equal((await call("groups")).status, 503);
});

test("test route sends the fixed text and logs kind test", async () => {
  const sent = [];
  const client = setup({ waha: { sendText: async (...a) => sent.push(a) }, client: clientFor({ whatsapp_recipients: ok({ id: "r-1", phone: "6281@c.us" }), whatsapp_messages: ok([{ id: "m" }]) }) });
  assert.equal((await call("test")).status, 200);
  assert.deepEqual(sent, [["6281@c.us", "Pesan uji dari gmahkrinegetan.web.id."]]);
  const row = client.calls[0].ops.find((o) => o[0] === "insert")[1];
  assert.equal(row.kind, "test"); assert.equal(row.status, "sent"); assert.equal(row.sent_by, "admin-1");
});

test("retry: deleted source is 410; failed row re-sends through sendStaffNotification", async () => {
  const log = { id: "m-1", kind: "staff_notification", status: "failed", source_table: "prayer_requests", source_id: "s-1", recipient_id: "r-1" };
  setup({ waha: { sendText: async () => {} }, client: clientFor({ whatsapp_messages: ok(log), prayer_requests: ok(null) }) });
  const gone = await call("retry");
  assert.equal(gone.status, 410); assert.equal((await gone.json()).error, "Data asli sudah dihapus.");
  const sent = [];
  const client = setup({ waha: { sendText: async (...a) => sent.push(a) }, client: clientFor({
    whatsapp_messages: (q) => q.ops.some((o) => o[0] === "insert") ? { data: null, error: null } : { data: q.ops.some((o) => o[1] === "status") ? [] : log, error: null },
    prayer_requests: ok({ id: "s-1", name: "A", request: "doa", created_at: "2026-01-01T00:00:00Z" }),
    whatsapp_recipients: ok({ id: "r-1", phone: "6281@c.us", active: true, notify_prayer: true }) }) });
  assert.equal((await call("retry")).status, 200);
  assert.equal(sent.length, 1);
  assert.ok(client.calls.some((q) => q.table === "whatsapp_messages"));
});

test("recipient PATCH/DELETE succeed and missing rows are 404", async () => {
  setup({ client: clientFor({ whatsapp_recipients: ok({ id: "r-1" }) }) });
  assert.equal((await call("patch")).status, 200);
  setup({ client: clientFor({ whatsapp_recipients: ok([{ id: "r-1" }]) }) });
  assert.equal((await call("delete")).status, 200);
  setup({ client: clientFor({ whatsapp_recipients: ok([]) }) });
  assert.equal((await call("delete")).status, 404);
});

const failedLog = { id: "m-1", kind: "staff_notification", status: "failed", source_table: "prayer_requests", source_id: "s-1", recipient_id: "r-1" };
const sentCheck = (q) => q.ops.some((o) => o[0] === "eq" && o[1] === "status" && o[2] === "sent");
function retrySetup({ log = failedLog, recipient = { id: "r-1", phone: "6281@c.us", active: true, notify_prayer: true }, already = [] } = {}) {
  const sent = [];
  setup({ waha: { sendText: async (...a) => sent.push(a) }, client: clientFor({
    whatsapp_messages: (q) => ({ data: sentCheck(q) ? already : log, error: null }),
    prayer_requests: ok({ id: "s-1", name: "A", request: "doa", created_at: "2026-01-01T00:00:00Z" }),
    whatsapp_recipients: ok(recipient) }) });
  return sent;
}

test("retry refuses duplicates, inactive or missing recipients and rows that did not fail", async () => {
  let sent = retrySetup({ already: [{ id: "x" }] });
  let res = await call("retry");
  assert.equal(res.status, 409); assert.equal((await res.json()).error, "Pesan ini sudah terkirim."); assert.equal(sent.length, 0);
  sent = retrySetup({ recipient: { id: "r-1", phone: "6281@c.us", active: false } });
  res = await call("retry");
  assert.equal(res.status, 409); assert.equal((await res.json()).error, "Penerima sudah dinonaktifkan."); assert.equal(sent.length, 0);
  sent = retrySetup({ recipient: { id: "r-1", phone: "6281@c.us", active: true, notify_prayer: false, notify_visit: true } });
  res = await call("retry");
  assert.equal(res.status, 409); assert.equal((await res.json()).error, "Penerima tidak lagi menerima notifikasi jenis ini."); assert.equal(sent.length, 0);
  retrySetup({ log: { ...failedLog, status: "sent" } });
  assert.equal((await call("retry")).status, 400);
  retrySetup({ recipient: null });
  res = await call("retry");
  assert.equal(res.status, 410); assert.equal((await res.json()).error, "Penerima sudah dihapus.");
});

test("test route: WAHA failure is 502 and logs a failed row", async () => {
  const client = setup({ waha: { sendText: async () => { throw new Error("boom"); } }, client: clientFor({ whatsapp_recipients: ok({ id: "r-1", phone: "6281@c.us" }), whatsapp_messages: ok([{ id: "m" }]) }) });
  const res = await call("test");
  assert.equal(res.status, 502); assert.ok(!(await res.text()).includes("boom"));
  const row = client.calls[0].ops.find((o) => o[0] === "insert")[1];
  assert.equal(row.kind, "test"); assert.equal(row.status, "failed"); assert.equal(row.error, "boom");
});

const petugasLog = { id: "m-1", kind: "petugas", status: "failed", source_table: "worship_services", source_id: "w-1", contact_id: "c-1", chat_id: "6281234567890@c.us", created_at: "2026-12-16T10:00:00+00:00" };
const contacts = [
  { id: "c-1", name: "Budi", role: "Pemusik", phone: "6281234567890@c.us" },
  { id: "c-2", name: "Budi", role: "Liturgos", phone: "6281234567890@c.us" },
  { id: "c-3", name: "Sari", role: "Usher", phone: "6289999999999@c.us" },
];
function petugasSetup({ log = petugasLog, contact = contacts[0], source = { id: "w-1", title: "Ibadah", service_date: "2026-12-20", service_time: "09:00", status: "published" }, already = [], fail = false } = {}) {
  const sent = [], checks = [];
  const client = setup({ waha: { sendText: async (...a) => { if (fail) throw new Error("boom 6281234567890"); sent.push(a); } }, client: clientFor({
    whatsapp_messages: (q) => q.ops.some((o) => o[0] === "insert") ? { data: null, error: null } : sentCheck(q) ? (checks.push(q), { data: already, error: null }) : { data: log, error: null },
    kontak_petugas: (q) => ({ data: q.ops.some((o) => o[0] === "eq" && o[1] === "id") ? contact : contacts, error: null }),
    worship_services: ok(source) }) });
  return { sent, client, checks };
}

test("retry petugas: deleted contact, masked chat_id or deleted source are 410", async () => {
  let { sent } = petugasSetup({ contact: null });
  let res = await call("retry");
  assert.equal(res.status, 410); assert.equal((await res.json()).error, "Kontak petugas sudah dihapus."); assert.equal(sent.length, 0);
  petugasSetup({ log: { ...petugasLog, chat_id: "***7890" } });
  res = await call("retry");
  assert.equal(res.status, 410); assert.equal((await res.json()).error, "Kontak petugas sudah dihapus.");
  petugasSetup({ source: null });
  res = await call("retry");
  assert.equal(res.status, 410); assert.equal((await res.json()).error, "Data asli sudah dihapus.");
  const draft = petugasSetup({ source: { id: "w-1", title: "Ibadah", status: "draft" } });
  res = await call("retry");
  assert.equal(res.status, 409); assert.equal((await res.json()).error, "Data asli tidak lagi diterbitkan."); assert.equal(draft.sent.length, 0);
});

test("retry petugas: already sent is 409; success sends merged roles and logs sent_by", async () => {
  let { sent, checks } = petugasSetup({ already: [{ id: "x" }] });
  let res = await call("retry");
  assert.equal(res.status, 409); assert.equal((await res.json()).error, "Pesan ini sudah terkirim."); assert.equal(sent.length, 0);
  // An older success must not block retrying a newer failure: only sends after this failed row count.
  assert.ok(checks[0].ops.some((o) => o[0] === "gt" && o[1] === "created_at" && o[2] === petugasLog.created_at));
  const s = petugasSetup();
  assert.equal((await call("retry")).status, 200);
  assert.equal(s.sent.length, 1); assert.equal(s.sent[0][0], "6281234567890@c.us");
  assert.ok(s.sent[0][1].startsWith("Shalom, Budi."));
  assert.ok(s.sent[0][1].includes("*Pemusik, Liturgos*"));
  const row = s.client.calls.find((q) => q.table === "whatsapp_messages").ops.find((o) => o[0] === "insert")[1];
  assert.equal(row.kind, "petugas"); assert.equal(row.status, "sent"); assert.equal(row.sent_by, "admin-1"); assert.equal(row.chat_id, "6281234567890@c.us");
});

test("retry petugas: WAHA failure is 502 and never leaks the full number", async () => {
  const s = petugasSetup({ fail: true });
  const res = await call("retry");
  assert.equal(res.status, 502);
  const row = s.client.calls.find((q) => q.table === "whatsapp_messages").ops.find((o) => o[0] === "insert")[1];
  assert.equal(row.status, "failed"); assert.equal(row.error, "Pengiriman gagal");
});

test("pastoral sends only to active category numbers missing a successful log", async () => {
  for (const [table, flag] of Object.entries({ prayer_requests: "notify_prayer", visitor_submissions: "notify_visit", study_interest_leads: "notify_study_interest" })) {
    const phones = [];
    const client = setup({ waha: { sendText: async phone => phones.push(phone) }, client: clientFor({
      [table]: ok({ id: "x", name: "Test" }),
      whatsapp_recipients: q => {
        assert.deepEqual(q.ops.slice(1), [["eq", "active", true], ["eq", flag, true]]);
        return { data: [{ id: "a", phone: "old" }, { id: "b", phone: "new" }] };
      },
      whatsapp_messages: q => {
        if (q.ops[0][0] === "insert") return { data: null };
        for (const [key, value] of Object.entries({ kind: "staff_notification", source_table: table, source_id: "x", status: "sent" }))
          assert.ok(q.ops.some(([op, k, v]) => op === "eq" && k === key && v === value));
        return { data: [{ chat_id: "old" }] };
      },
    }) });
    const res = await routes.pastoral.POST(req({ table, id: "x", phone: "ignored" }));
    assert.deepEqual(await res.json(), { sent: 1, failed: 0, skipped: 1 });
    assert.deepEqual(phones, ["new"]);
    assert.equal(client.calls[0].ops[0][1].sent_by, "admin-1");
  }
});

test("pastoral rejects unknown sources and missing category permission", async () => {
  setup();
  assert.equal((await routes.pastoral.POST(req({ table: "constructor", id: "x" }))).status, 400);
  globalThis[G].permissions = [];
  assert.equal((await call("pastoral")).status, 403);
});

test("pastoral can send without any previous log and reports partial failures", async () => {
  const client = setup({
    waha: { sendText: async phone => { if (phone === "offline") throw new Error("offline"); } },
    client: clientFor({
      study_interest_leads: ok({ id: "x", name: "Test", message: "Test" }),
      whatsapp_recipients: ok([{ id: "a", phone: "online" }, { id: "b", phone: "offline" }]),
      whatsapp_messages: ok([]),
    }),
  });
  const res = await routes.pastoral.POST(req({ table: "study_interest_leads", id: "x" }));
  assert.deepEqual(await res.json(), { sent: 1, failed: 1, skipped: 0 });
  assert.deepEqual(client.calls.map(q => q.ops[0][1].status), ["sent", "failed"]);
});
