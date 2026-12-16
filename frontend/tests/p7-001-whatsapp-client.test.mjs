import assert from "node:assert/strict";
import test from "node:test";
import { createWahaClient, isConfigured, wahaFromEnv, WahaError } from "../src/lib/whatsapp/client.mjs";

const KEY = "rahasia-kunci-123";
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function setup(respond) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push([url, init]);
    return respond(url, init);
  };
  // Trailing slash on purpose: the client must trim it.
  return { calls, client: createWahaClient({ url: "http://waha:3000/", apiKey: KEY, fetchImpl }) };
}

test("sendText posts to /api/sendText with key header and JSON body", async () => {
  const { calls, client } = setup(() => json({ id: "x" }, 201));
  await client.sendText("6281234567890@c.us", "halo");
  const [url, init] = calls[0];
  assert.equal(url, "http://waha:3000/api/sendText");
  assert.equal(init.method, "POST");
  assert.equal(init.headers["X-Api-Key"], KEY);
  assert.deepEqual(JSON.parse(init.body), { session: "default", chatId: "6281234567890@c.us", text: "halo" });
});

test("sendImage posts file and caption to /api/sendImage", async () => {
  const { calls, client } = setup(() => json({}, 201));
  const file = { mimetype: "image/png", filename: "a.png", data: "QUJD" };
  await client.sendImage("1@g.us", file, "cap");
  assert.equal(calls[0][0], "http://waha:3000/api/sendImage");
  assert.deepEqual(JSON.parse(calls[0][1].body), { session: "default", chatId: "1@g.us", file, caption: "cap" });
});

test("listGroups maps array and id-keyed object responses", async () => {
  const fromArray = setup(() => json([{ id: "123@g.us", subject: "Grup Contoh", participants: [] }]));
  assert.deepEqual(await fromArray.client.listGroups(), [{ id: "123@g.us", name: "Grup Contoh" }]);
  assert.equal(fromArray.calls[0][0], "http://waha:3000/api/default/groups?exclude=participants");
  assert.equal(fromArray.calls[0][1].method, "GET");
  const fromMap = setup(() => json({ "9@g.us": { id: "9@g.us", subject: "Lain" } }));
  assert.deepEqual(await fromMap.client.listGroups(), [{ id: "9@g.us", name: "Lain" }]);
});

test("sessionStatus returns status and me id", async () => {
  const { calls, client } = setup(() => json({ name: "default", status: "WORKING", me: { id: "62812@c.us", pushName: "G" } }));
  assert.deepEqual(await client.sessionStatus(), { status: "WORKING", me: "62812@c.us" });
  assert.equal(calls[0][0], "http://waha:3000/api/sessions/default");
  const stopped = setup(() => json({ status: "SCAN_QR_CODE", me: null }));
  assert.deepEqual(await stopped.client.sessionStatus(), { status: "SCAN_QR_CODE", me: null });
});

test("non-2xx throws WahaError with status and no key or message body", async () => {
  const { client } = setup(() => json({ error: `bad ${KEY} secret text` }, 401));
  await assert.rejects(client.sendText("1@c.us", "rahasia pesan"), (e) => {
    assert.ok(e instanceof WahaError);
    assert.equal(e.status, 401);
    assert.ok(!e.message.includes(KEY) && !e.message.includes("rahasia pesan"));
    return true;
  });
});

test("hanging fetch is aborted after timeoutMs", async () => {
  const fetchImpl = (_u, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(init.signal.reason)));
  const client = createWahaClient({ url: "http://x", apiKey: KEY, fetchImpl, timeoutMs: 20 });
  await assert.rejects(client.sendText("1@c.us", "t"), (e) => e instanceof WahaError && e.status === null && !e.message.includes(KEY));
});

test("isConfigured and wahaFromEnv", () => {
  assert.equal(isConfigured({ WAHA_URL: "x" }), false);
  assert.equal(isConfigured({ WAHA_URL: "x", WAHA_API_KEY: "k" }), true);
  assert.equal(wahaFromEnv({}), null);
  assert.equal(typeof wahaFromEnv({ WAHA_URL: "http://x", WAHA_API_KEY: "k", WAHA_SESSION: "s" }).sendText, "function");
});

test("body that stalls after headers is bounded by timeoutMs", async () => {
  const stalled = () => new Response(new ReadableStream({ start() {} }), { status: 200 });
  const client = createWahaClient({ url: "http://x", apiKey: KEY, fetchImpl: async () => stalled(), timeoutMs: 20 });
  for (const call of [() => client.sendText("1@c.us", "t"), () => client.listGroups(), () => client.sessionStatus()]) {
    await assert.rejects(call(), (e) => e instanceof WahaError && e.message === "WAHA timeout");
  }
});

test("reads reject unparseable, null, and non-object bodies; sends ignore a bad 2xx body", async () => {
  for (const body of ["<html>", "null"]) {
    const { client } = setup(() => new Response(body, { status: 200 }));
    await assert.rejects(client.listGroups(), WahaError);
    await assert.rejects(client.sessionStatus(), WahaError);
  }
  const { client } = setup(() => new Response("<html>", { status: 201 }));
  await client.sendText("1@c.us", "t");
});

test("listGroups drops items without an id", async () => {
  const { client } = setup(() => json([{ subject: "Tanpa id" }, { id: "1@g.us", subject: "Ada" }]));
  assert.deepEqual(await client.listGroups(), [{ id: "1@g.us", name: "Ada" }]);
});

test("qrImage returns bytes and mimetype, and rejects a non-image response", async () => {
  const png = new Response(Buffer.from([1, 2, 3]), { status: 200, headers: { "content-type": "image/png" } });
  const { client } = setup(() => png);
  const qr = await client.qrImage();
  assert.equal(qr.mimetype, "image/png"); assert.deepEqual([...qr.data], [1, 2, 3]);
  const bad = setup(() => json({ message: "x" }));
  await assert.rejects(bad.client.qrImage(), (e) => e instanceof WahaError && e.message === "Respons WAHA tidak valid");
});
