import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { classifyFailure, runDispatch, vapidFromEnv } from "../src/lib/notifications/sender.mjs";

const root = resolve(import.meta.dirname, "..");
const VAPID = { subject: "mailto:uji@example.invalid", publicKey: "pub", privateKey: "priv" };

const fakeAdmin = (due) => {
  const marks = [];
  return {
    marks,
    rpc: async (name, args) => {
      if (name === "notification_fan_out") return { data: 3, error: null };
      if (name === "notification_due_deliveries") return { data: due, error: null };
      if (name === "notification_mark_delivery") { marks.push(args); return { data: null, error: null }; }
      throw new Error(`unexpected ${name}`);
    },
  };
};
const row = (id) => ({ id, endpoint: `https://push.example.invalid/${id}`, p256dh: "k", auth: "a", title: "Judul uji", url: "/kegiatan" });
const failure = (statusCode) => Object.assign(new Error("boom"), { statusCode });

test("push stays off unless all three server settings are present", () => {
  assert.equal(vapidFromEnv({}), null);
  assert.equal(vapidFromEnv({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "s" }), null, "the subject is required");
  assert.deepEqual(vapidFromEnv({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "s", VAPID_SUBJECT: "mailto:a@b.invalid" }), { subject: "mailto:a@b.invalid", publicKey: "p", privateKey: "s" });
});

test("failures are sorted into gone, retry and final", () => {
  assert.equal(classifyFailure(failure(410)).result, "gone");
  assert.equal(classifyFailure(failure(404)).result, "gone");
  assert.equal(classifyFailure(failure(429)).result, "retry");
  assert.equal(classifyFailure(failure(503)).result, "retry");
  assert.equal(classifyFailure(new Error("ECONNRESET")).result, "retry", "a network error has no status and is retried");
  assert.equal(classifyFailure(failure(400)).result, "failed");
  assert.equal(classifyFailure(failure(403)).result, "failed");
});

test("a dispatch sends only title and path, then reports each outcome", async () => {
  const admin = fakeAdmin([row("1"), row("2"), row("3"), row("4")]);
  const sent = [];
  const outcomes = { 1: null, 2: failure(410), 3: failure(503), 4: failure(400) };
  const summary = await runDispatch({
    admin, vapid: VAPID,
    send: async (subscription, payload, options) => {
      const id = subscription.endpoint.split("/").pop();
      sent.push({ subscription, payload, options });
      if (outcomes[id]) throw outcomes[id];
      return { statusCode: 201 };
    },
  });
  assert.deepEqual(summary, { queued: 3, attempted: 4, sent: 1, retry: 1, failed: 1, gone: 1 });
  assert.deepEqual(JSON.parse(sent[0].payload), { title: "Judul uji", url: "/kegiatan" }, "nothing but title and path is pushed");
  assert.equal(sent[0].options.vapidDetails, VAPID);
  assert.deepEqual(admin.marks.map((m) => m.p_result).sort(), ["failed", "gone", "retry", "sent"]);
});

test("nothing due means nothing sent", async () => {
  let calls = 0;
  const summary = await runDispatch({ admin: fakeAdmin([]), vapid: VAPID, send: async () => { calls += 1; } });
  assert.equal(calls, 0);
  assert.equal(summary.attempted, 0);
});

test("a database error stops the run instead of marking deliveries sent", async () => {
  const broken = { rpc: async () => ({ data: null, error: { message: "secret detail" } }) };
  await assert.rejects(() => runDispatch({ admin: broken, vapid: VAPID, send: async () => ({}) }), /notification_fan_out_failed/);
});

test("secrets and endpoints stay on the server and out of logs", () => {
  const read = (file) => readFileSync(resolve(root, file), "utf8");
  for (const file of ["src/lib/notifications/sender.mjs", "src/lib/notifications/dispatch.ts", "src/app/api/internal/notifikasi/kirim/route.ts", "src/app/api/staff/notifikasi/route.ts"]) {
    const source = read(file);
    assert.doesNotMatch(source, /console\.(log|error|warn)\([^)]*(endpoint|privateKey|VAPID_PRIVATE|CRON_SECRET|title)/i, `${file} logs a sensitive value`);
  }
  assert.doesNotMatch(read("src/components/notifications/NotificationCentre.tsx"), /VAPID_PRIVATE|sender|dispatch/, "the browser bundle never reaches the sender");
  const route = read("src/app/api/internal/notifikasi/kirim/route.ts");
  assert.match(route, /timingSafeEqual/);
  assert.match(route, /if \(!secret\) return false/, "without CRON_SECRET nobody is let in");
});

test("the cron, the service worker and the Portal Staff tab are wired to the sender", () => {
  const read = (file) => readFileSync(resolve(root, file), "utf8");
  const vercel = JSON.parse(read("vercel.json"));
  assert.deepEqual(vercel.crons.map((c) => c.path), ["/api/internal/notifikasi/kirim", "/api/internal/whatsapp/bersihkan", "/api/internal/whatsapp/pengingat"]);
  const sw = read("public/sw.js");
  assert.match(sw, /addEventListener\("push"/);
  assert.ok(sw.includes(".test(data.url)") && sw.includes("(?!"), "a pushed url must start with a single slash");
  assert.match(sw, /addEventListener\("notificationclick"/);
  assert.match(read("src/components/staff/StaffDashboard.tsx"), /activeTab === "push" \?\s*\(\s*<PushDeliveryPanel/);
  assert.match(read("src/components/staff/StaffSidebar.tsx"), /"courses", "push"\]/);
});
