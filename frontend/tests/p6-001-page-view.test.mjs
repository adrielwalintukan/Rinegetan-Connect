// frontend/tests/p6-001-page-view.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { handlePageView, isBotRequest, normalizePagePath, STAFF_DEVICE_KEY } from "../src/lib/analytics/page-view.mjs";

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const browser = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";
const post = (body, headers = {}) => new Request("http://localhost/api/statistik/tayang", {
  method: "POST",
  headers: { "content-type": "application/json", "user-agent": browser, ...headers },
  body: typeof body === "string" ? body : JSON.stringify(body),
});
const admin = (impl) => {
  const calls = [];
  return { calls, client: { rpc: async (name, args) => { calls.push([name, args]); return impl ? impl() : { error: null }; } } };
};

test("public paths are normalised and everything else is refused", () => {
  assert.equal(normalizePagePath("/"), "/");
  assert.equal(normalizePagePath("/kegiatan/"), "/kegiatan");
  assert.equal(normalizePagePath("/pelajari-alkitab/materi-uji"), "/pelajari-alkitab/materi-uji");
  assert.equal(normalizePagePath("/sekolah-sabat/2026-q4/01/sabat"), "/sekolah-sabat/2026-q4/01/sabat");
  for (const bad of ["/staff", "/staff/login", "/api/x", "/auth/callback", "/kegiatan?x=1", "/kegiatan#a", "/a/../staff",
    "/kegiatan/../staff", "//evil.example", "/Kegiatan", "/" + "a".repeat(250), "kegiatan", "", 42, null, undefined]) {
    assert.equal(normalizePagePath(bad), null, String(bad));
  }
});

test("bots, link previews and prefetches are recognised", () => {
  assert.equal(isBotRequest(new Headers({ "user-agent": browser })), false);
  assert.equal(isBotRequest(new Headers({ "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" })), true);
  assert.equal(isBotRequest(new Headers({ "user-agent": "facebookexternalhit/1.1" })), true);
  assert.equal(isBotRequest(new Headers({ "user-agent": "Mozilla/5.0 HeadlessChrome/131" })), true);
  assert.equal(isBotRequest(new Headers({})), true);
  assert.equal(isBotRequest(new Headers({ "user-agent": browser, "sec-purpose": "prefetch;prerender" })), true);
  assert.equal(isBotRequest(new Headers({ "user-agent": browser, purpose: "prefetch" })), true);
});

test("a normal visit records exactly one view of the normalised path", async () => {
  const db = admin();
  const response = await handlePageView(post({ path: "/kegiatan/" }), { createAdmin: () => db.client });
  assert.equal(response.status, 204);
  assert.deepEqual(db.calls, [["record_page_view", { p_path: "/kegiatan" }]]);
});

test("bots, invalid paths and malformed bodies are answered 204 without counting", async () => {
  for (const request of [
    post({ path: "/kegiatan" }, { "user-agent": "Googlebot" }),
    post({ path: "/staff" }),
    post({ path: "/kegiatan?utm=1" }),
    post({ nope: true }),
    post("not json"),
    post("x".repeat(5000)),
  ]) {
    const db = admin();
    const response = await handlePageView(request, { createAdmin: () => db.client });
    assert.equal(response.status, 204);
    assert.equal(db.calls.length, 0);
  }
});

test("a database or configuration failure never reaches the visitor", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const failing = admin(() => ({ error: { message: "PRIVATE_SENTINEL" } }));
    const res1 = await handlePageView(post({ path: "/" }), { createAdmin: () => failing.client });
    assert.equal(res1.status, 204);
    assert.equal(await res1.text(), "");
    const res2 = await handlePageView(post({ path: "/" }), { createAdmin: () => { throw new Error("PRIVATE_SENTINEL"); } });
    assert.equal(res2.status, 204);
    const throwing = { rpc: async () => { throw new Error("PRIVATE_SENTINEL"); } };
    assert.equal((await handlePageView(post({ path: "/" }), { createAdmin: () => throwing })).status, 204);
  } finally {
    console.error = original;
  }
});

test("route, beacon and layout are wired without touching the pastoral visit route", () => {
  const route = read("app/api/statistik/tayang/route.ts");
  assert.match(route, /handlePageView/);
  assert.match(route, /createSupabaseAdminClient/);
  const beacon = read("components/runtime/PageViewBeacon.tsx");
  assert.match(beacon, /sendBeacon\("\/api\/statistik\/tayang"/);
  assert.match(beacon, /STAFF_DEVICE_KEY/);
  assert.equal(STAFF_DEVICE_KEY, "rc_staff_device");
  assert.match(read("app/(public)/layout.tsx"), /<PageViewBeacon \/>/);
  assert.match(read("app/api/kunjungan/route.ts"), /visitor_submissions/);
});
