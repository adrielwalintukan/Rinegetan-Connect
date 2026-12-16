// frontend/tests/p7-008-whatsapp-petugas-route.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTypeScript } from "./helpers/load-typescript.mjs";

const G = Symbol.for("p7-008");
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const modules = {
  "@/lib/supabase/server": dataUrl(`export const createServerSupabaseClient = async () => globalThis[Symbol.for("p7-008")].client;`),
  "@/lib/staff/server": dataUrl(`export const requirePermission = async (_c, code) => { const s = globalThis[Symbol.for("p7-008")]; s.asked = code; if (s.deny) { const e = new Error(s.deny); e.name = "StaffAccessError"; e.code = s.deny; throw e; } return { user: { id: "u-1" } }; };`),
  "@/lib/whatsapp/admin": new URL("../src/lib/whatsapp/admin.mjs", import.meta.url).href,
  "@/lib/whatsapp/petugas": new URL("../src/lib/whatsapp/petugas.mjs", import.meta.url).href,
};
const route = await loadTypeScript("src/app/api/staff/whatsapp/petugas/route.ts", modules);

const ID = "11111111-1111-1111-1111-111111111111";
function setup({ deny = null, rows = [], rpcError = null } = {}) {
  const state = { deny, rpcCalls: [], eqs: [] };
  state.client = {
    from: () => { const chain = { select: () => chain, eq: (...a) => { state.eqs.push(a); return chain; }, order: async () => ({ data: rows, error: null }) }; return chain; },
    rpc: async (name, args) => { state.rpcCalls.push([name, args]); return rpcError ? { data: null, error: rpcError } : { data: rows, error: null }; },
  };
  globalThis[G] = state;
  return state;
}
const put = (body) => route.PUT(new Request("http://127.0.0.1/x", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
const get = (qs) => route.GET(new Request(`http://127.0.0.1/x?${qs}`));
const body = (contacts, source_table = "worship_services") => ({ source_table, source_id: ID, contacts });

test("no permission is 403; another source table is 400", async () => {
  setup({ deny: "not_admin" });
  assert.equal((await put(body([]))).status, 403);
  assert.equal((await get(`source_table=events&source_id=${ID}`)).status, 403);
  setup();
  assert.equal((await put(body([], "announcements"))).status, 400);
  assert.equal((await get(`source_table=prayer_requests&source_id=${ID}`)).status, 400);
});

test("source_id must be a UUID: 400 for GET and PUT", async () => {
  const s = setup();
  assert.equal((await get("source_table=events&source_id=abc")).status, 400);
  assert.equal((await put({ ...body([]), source_id: "abc" })).status, 400);
  assert.equal(s.rpcCalls.length, 0);
});

test("permission follows the table", async () => {
  const s = setup();
  await put(body([], "events")); assert.equal(s.asked, "konten.kelola");
  await put(body([])); assert.equal(s.asked, "ibadah.kelola");
});

test("PUT sends normalized phones to the RPC; rows without phone are skipped", async () => {
  const s = setup({ rows: [{ id: "k1", role: "Doa", name: "Ani", phone: "6281234567890@c.us" }] });
  const res = await put(body([{ role: "Doa", name: "Ani", phone: "0812-3456-7890" }, { role: "Musik", name: "Budi", phone: "" }]));
  assert.equal(res.status, 200);
  assert.deepEqual(s.rpcCalls[0], ["save_kontak_petugas", { p_source_table: "worship_services", p_source_id: ID, p_contacts: [{ role: "Doa", name: "Ani", phone: "6281234567890@c.us", position: 0 }] }]);
  assert.equal((await res.json()).data[0].phone_masked, "***7890");
});

test("bad number is 400, duplicate (role,name) is 400, RPC 23505 is 409", async () => {
  setup();
  const bad = await put(body([{ role: "Doa", name: "Ani", phone: "123" }]));
  assert.equal(bad.status, 400); assert.equal((await bad.json()).error, "Nomor WhatsApp tidak valid.");
  const dup = await put(body([{ role: "Doa", name: "Ani", phone: "081234567890" }, { role: "Doa", name: "Ani", phone: "081234567891" }]));
  assert.equal(dup.status, 400); assert.equal((await dup.json()).error, "Peran dan nama petugas tidak boleh ganda.");
  setup({ rpcError: { code: "23505" } });
  const conflict = await put(body([]));
  assert.equal(conflict.status, 409); assert.equal((await conflict.json()).error, "Data petugas sedang diubah, coba lagi.");
});

test("GET returns the phone for prefill and a masked copy", async () => {
  const s = setup({ rows: [{ id: "k1", role: "Doa", name: "Ani", phone: "6281234567890@c.us", position: 0 }] });
  const res = await get(`source_table=events&source_id=${ID}`);
  assert.deepEqual(await res.json(), { data: [{ id: "k1", role: "Doa", name: "Ani", phone: "6281234567890@c.us", phone_masked: "***7890" }] });
  assert.deepEqual(s.eqs[0], ["event_id", ID]);
});
