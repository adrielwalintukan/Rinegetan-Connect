import assert from "node:assert/strict";
import test from "node:test";
import { loadTypeScript } from "./helpers/load-typescript.mjs";

const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const S = `globalThis[Symbol.for("p7-010")]`;
const modules = {
  "@/lib/supabase/admin": dataUrl(`export const createSupabaseAdminClient = () => { if (${S}.noAdmin) throw new Error("env"); return { rpc: async (name) => { ${S}.rpc.push(name); return ${S}.result; } }; };`),
  "@/lib/api/errors": dataUrl(`export const GENERIC_ERROR_MESSAGE = "Terjadi kesalahan.";`),
};
const route = await loadTypeScript("src/app/api/internal/whatsapp/bersihkan/route.ts", modules);
const call = (auth, method = "GET") => route[method](new Request("http://x/api", { method, headers: auth ? { authorization: auth } : {} }));
const reset = (over = {}) => { globalThis[Symbol.for("p7-010")] = { rpc: [], result: { data: 3, error: null }, ...over }; };

test("rejects missing, wrong, and unset secret without calling the RPC", async () => {
  reset();
  process.env.CRON_SECRET = "s3cret";
  assert.equal((await call(null)).status, 401);
  assert.equal((await call("Bearer nope")).status, 401);
  delete process.env.CRON_SECRET;
  assert.equal((await call("Bearer undefined")).status, 401);
  assert.deepEqual(globalThis[Symbol.for("p7-010")].rpc, []);
});

test("correct secret purges and returns the count (GET and POST)", async () => {
  reset(); process.env.CRON_SECRET = "s3cret";
  for (const m of ["GET", "POST"]) {
    const res = await call("Bearer s3cret", m);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { success: true, data: { deleted: 3 } });
  }
  assert.deepEqual(globalThis[Symbol.for("p7-010")].rpc, ["purge_expired_kontak_petugas", "purge_expired_kontak_petugas"]);
});

test("503 without service role, generic 500 on RPC error", async () => {
  process.env.CRON_SECRET = "s3cret";
  reset({ noAdmin: true });
  assert.equal((await call("Bearer s3cret")).status, 503);
  reset({ result: { data: null, error: { message: "boom 6281234567890" } } });
  const res = await call("Bearer s3cret");
  assert.equal(res.status, 500);
  assert.ok(!JSON.stringify(await res.json()).includes("6281234567890"));
});
