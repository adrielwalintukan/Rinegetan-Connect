// frontend/tests/p7-009-whatsapp-ganti-bot.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadTypeScript } from "./helpers/load-typescript.mjs";
import { whatsappStatus } from "../src/lib/whatsapp/admin.mjs";
import { WahaError } from "../src/lib/whatsapp/client.mjs";

const G = Symbol.for("p7-009");
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const modules = {
  "@/lib/supabase/server": dataUrl(`export const createServerSupabaseClient = async () => globalThis[Symbol.for("p7-009")].client;`),
  "@/lib/staff/server": dataUrl(`export const requirePermission = async (_c, code) => { const s = globalThis[Symbol.for("p7-009")]; s.asked = code; if (s.deny) { const e = new Error(s.deny); e.name = "StaffAccessError"; e.code = s.deny; throw e; } return { user: { id: "admin-1" } }; };`),
  "@/lib/whatsapp/client": dataUrl(`export const wahaFromEnv = () => globalThis[Symbol.for("p7-009")].waha;`),
  "@/lib/whatsapp/admin": new URL("../src/lib/whatsapp/admin.mjs", import.meta.url).href,
};
const dir = "src/app/api/staff/whatsapp";
const session = await loadTypeScript(`${dir}/session/route.ts`, modules);
const qr = await loadTypeScript(`${dir}/qr/route.ts`, modules);
const status = await loadTypeScript(`${dir}/status/route.ts`, modules);
const settings = await loadTypeScript(`${dir}/settings/route.ts`, modules);

function clientFor(table = {}) {
  const calls = [];
  return { calls, from(name) {
    const q = { name, ops: [] };
    const chain = new Proxy({}, { get: (_, op) => {
      if (op === "then") return (res) => res(table[name] ?? { data: [{ id: 1 }], error: null });
      return (...args) => { q.ops.push([op, ...args]); if (op === "update") calls.push(q); return chain; };
    } });
    return chain;
  } };
}
const setup = ({ deny = null, waha = null, client = clientFor() } = {}) => { globalThis[G] = { deny, waha, client }; return client; };
const post = (body) => new Request("http://127.0.0.1/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("all three routes: no permission gives 403 and asks hak_akses.kelola", async () => {
  setup({ deny: "not_admin" });
  assert.equal((await session.POST(post({ action: "ganti" }))).status, 403);
  assert.equal((await qr.GET()).status, 403);
  assert.equal((await status.GET()).status, 403);
  assert.equal(globalThis[G].asked, "hak_akses.kelola");
});

test("ganti calls logout then start; unreachable WAHA gives 503 and leaves settings untouched", async () => {
  const order = [];
  const client = setup({ waha: { logout: async () => order.push("logout"), start: async () => order.push("start"), sessionStatus: async () => ({ status: "SCAN_QR_CODE", me: null }) } });
  const res = await session.POST(post({ action: "ganti" }));
  assert.equal(res.status, 200); assert.deepEqual(order, ["logout", "start"]);
  const untouched = setup({ waha: { logout: async () => { throw new WahaError("WAHA tidak dapat dihubungi"); }, start: async () => order.push("x") } });
  const down = await session.POST(post({ action: "ganti" }));
  assert.equal(down.status, 503); assert.match((await down.json()).error, /tidak dapat dihubungi/i);
  assert.equal(client.calls.length, 1); assert.equal(untouched.calls.length, 0); assert.ok(!order.includes("x"));
  setup({ waha: {} });
  assert.equal((await session.POST(post({ action: "lain" }))).status, 400);
  setup();
  assert.equal((await session.POST(post({ action: "ganti" }))).status, 503);
});

test("ganti records the old bot on a group chosen before group_bot_id existed, or a marker when unknown", async () => {
  let client = setup({ waha: { logout: async () => {}, start: async () => {},
    sessionStatus: (() => { let n = 0; return async () => (n++ ? { status: "SCAN_QR_CODE", me: null } : { status: "WORKING", me: "628111@c.us" }); })() } });
  assert.equal((await session.POST(post({ action: "ganti" }))).status, 200);
  const ops = client.calls[0].ops;
  assert.deepEqual(ops.find((o) => o[0] === "update")[1], { group_bot_id: "628111@c.us" });
  assert.ok(ops.some((o) => o[0] === "is" && o[1] === "group_bot_id" && o[2] === null));
  assert.ok(ops.some((o) => o[0] === "not" && o[1] === "group_chat_id"));
  const row = { group_chat_id: "1@g.us", group_bot_id: "tidak-diketahui" };
  assert.equal((await whatsappStatus({ sessionStatus: async () => ({ status: "WORKING", me: "628222@c.us" }) }, row)).group_needs_reselect, true);
  client = setup({ waha: { logout: async () => {}, start: async () => {}, sessionStatus: async () => ({ status: "SCAN_QR_CODE", me: null }) } });
  await session.POST(post({ action: "ganti" }));
  assert.deepEqual(client.calls[0].ops.find((o) => o[0] === "update")[1], { group_bot_id: "tidak-diketahui" });
});

test("ganti: refused logout with the old number still WORKING is 409; refused but then SCAN_QR_CODE is 200", async () => {
  const refuse = async () => { throw new WahaError("WAHA menolak permintaan (HTTP 422)", 422); };
  setup({ waha: { logout: refuse, start: async () => {}, sessionStatus: async () => ({ status: "WORKING", me: "1@c.us" }) } });
  const stuck = await session.POST(post({ action: "ganti" }));
  assert.equal(stuck.status, 409); assert.equal((await stuck.json()).error, "Nomor lama belum terputus. Coba lagi.");
  setup({ waha: { logout: refuse, start: async () => {}, sessionStatus: async () => ({ status: "SCAN_QR_CODE", me: null }) } });
  assert.equal((await session.POST(post({ action: "ganti" }))).status, 200);
});

test("qr returns the image with no-store; not SCAN_QR_CODE or non-image gives 409", async () => {
  setup({ waha: { sessionStatus: async () => ({ status: "SCAN_QR_CODE", me: null }), qrImage: async () => ({ mimetype: "image/png", data: Buffer.from([1, 2]) }) } });
  const res = await qr.GET();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png"); assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [1, 2]);
  setup({ waha: { sessionStatus: async () => ({ status: "WORKING", me: "1@c.us" }) } });
  const no = await qr.GET();
  assert.equal(no.status, 409); assert.equal((await no.json()).error, "QR belum tersedia.");
  setup({ waha: { sessionStatus: async () => ({ status: "SCAN_QR_CODE", me: null }), qrImage: async () => { throw new WahaError("Respons WAHA tidak valid"); } } });
  assert.equal((await qr.GET()).status, 409);
});

test("group_needs_reselect only when group, group_bot_id and me are set and differ", async () => {
  const waha = (me) => ({ sessionStatus: async () => ({ status: "WORKING", me }) });
  const row = { group_chat_id: "1@g.us", group_bot_id: "628111@c.us" };
  assert.equal((await whatsappStatus(waha("628222@c.us"), row)).group_needs_reselect, true);
  assert.equal((await whatsappStatus(waha("628111@c.us"), row)).group_needs_reselect, false);
  assert.equal((await whatsappStatus(waha("628222@c.us"), { ...row, group_bot_id: null })).group_needs_reselect, false);
  assert.equal((await whatsappStatus(waha(null), row)).group_needs_reselect, false);
  assert.equal((await whatsappStatus(waha("628222@c.us"), { ...row, group_chat_id: null })).group_needs_reselect, false);
  setup({ waha: waha("628222@c.us"), client: clientFor({ whatsapp_settings: { data: row, error: null } }) });
  assert.equal((await (await status.GET()).json()).group_needs_reselect, true);
});

test("saving the group stores group_bot_id = me, or null when WAHA is unreachable", async () => {
  const body = { group_chat_id: "1@g.us", group_name: "Staf" };
  let client = setup({ waha: { sessionStatus: async () => ({ status: "WORKING", me: "628111@c.us" }) } });
  assert.equal((await settings.POST(post(body))).status, 200);
  assert.equal(client.calls[0].ops.find((o) => o[0] === "update")[1].group_bot_id, "628111@c.us");
  client = setup({ waha: { sessionStatus: async () => { throw new WahaError("x"); } } });
  assert.equal((await settings.POST(post(body))).status, 200);
  assert.equal(client.calls[0].ops.find((o) => o[0] === "update")[1].group_bot_id, null);
});

test("UI: ganti dialog, QR via same-origin route, polling and reselect warning", () => {
  const src = readFileSync(new URL("../src/components/staff/WhatsAppManager.tsx", import.meta.url), "utf8");
  for (const s of ["Ganti nomor bot", "Nomor bot sekarang akan diputus. Siapkan HP nomor baru untuk scan QR.", "/api/staff/whatsapp/qr?t=", "Coba lagi", "Nomor bot berganti. Pilih ulang grup jemaat.", "Tersambung: …"]) assert.ok(src.includes(s), s);
});
