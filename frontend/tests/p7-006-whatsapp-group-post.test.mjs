// frontend/tests/p7-006-whatsapp-group-post.test.mjs
// Synthetic data only.
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { createRequire } from "node:module";
import { loadTypeScript } from "./helpers/load-typescript.mjs";

const require = createRequire(import.meta.url);
const G = Symbol.for("p7-006");
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const modules = {
  "@/lib/supabase/server": dataUrl(`export const createServerSupabaseClient = async () => ({});`),
  "@/lib/supabase/admin": dataUrl(`export const createSupabaseAdminClient = () => globalThis[Symbol.for("p7-006")].admin;`),
  "@/lib/staff/server": dataUrl(`export const requirePermission = async (_client, code) => { const s = globalThis[Symbol.for("p7-006")]; (s.asked ??= []).push(code); if (s.deny) { const e = new Error(s.deny); e.name = "StaffAccessError"; e.code = s.deny; throw e; } return { role: "editor", permissions: [code], user: { id: "editor-1" } }; };`),
  "@/lib/whatsapp/client": dataUrl(`export const wahaFromEnv = () => globalThis[Symbol.for("p7-006")].waha;`),
  "@/lib/whatsapp/admin": new URL("../src/lib/whatsapp/admin.mjs", import.meta.url).href,
  "@/lib/whatsapp/group-post": new URL("../src/lib/whatsapp/group-post.mjs", import.meta.url).href,
};
const route = await loadTypeScript("src/app/api/staff/whatsapp/group-post/route.ts", modules);
const { WahaError } = await import("../src/lib/whatsapp/client.mjs");
const { announcementGroupText, eventGroupText, petugasText, reminderText } = await import("../src/lib/whatsapp/messages.mjs");

const PNG = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#336699" } }).png().toBuffer();
const ANN = { id: "a-1", title: "Pengumuman Uji", summary: "Ringkasan uji.", body: null, status: "published", cover_asset_id: "m-1" };
const ASSET = { storage_path: "flyer.png", status: "published", consent_status: "approved", hidden_at: null };

// Chainable stand-in: each table resolves to a canned result and every insert is recorded.
function fakeAdmin({ source = ANN, asset = ASSET, chat = "1@g.us", recent = [], last = [], download = true, contacts = [] } = {}) {
  const inserts = [];
  const results = {
    announcements: source, worship_services: source, media_assets: asset, whatsapp_settings: { group_chat_id: chat },
    profiles: { display_name: "Nama Uji" }, events: source, kontak_petugas: contacts,
  };
  return {
    inserts,
    storage: { from: () => ({ download: async () => (download ? { data: new Blob([PNG]) } : { data: null, error: new Error("x") }) }) },
    from(table) {
      const q = { ops: [] };
      const chain = new Proxy({}, { get: (_, op) => {
        if (op === "then") return (res) => {
          if (table !== "whatsapp_messages") return res({ data: results[table], error: null });
          const isLast = q.ops.some(([o]) => o === "order");
          return res({ data: isLast ? last : recent, error: null });
        };
        return (...args) => { q.ops.push([op, ...args]); if (op === "insert") inserts.push(args[0]); return chain; };
      } });
      return chain;
    },
  };
}
const fakeWaha = (fail = false, failPrivate = null) => {
  const sent = [];
  return { sent, sendText: async (chat, ...a) => { if (fail) throw new Error("WAHA down"); if (failPrivate && chat.endsWith("@c.us")) throw failPrivate; sent.push(["text", chat, ...a]); }, sendImage: async (...a) => { if (fail) throw new Error("WAHA down"); sent.push(["image", ...a]); } };
};
const setup = (state) => { globalThis[G] = { deny: null, ...state }; };
const post = (body = { source_table: "announcements", source_id: "a-1" }) =>
  route.POST(new Request("http://127.0.0.1/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

test("anonymous gets 401", async () => {
  setup({ deny: "not_authenticated", admin: fakeAdmin(), waha: fakeWaha() });
  assert.equal((await post()).status, 401);
});

test("each source table asks for its own manage right", async () => {
  setup({ admin: fakeAdmin(), waha: fakeWaha() });
  await post();
  await post({ source_table: "worship_services", source_id: "w-1" });
  assert.deepEqual(globalThis[G].asked, ["konten.kelola", "ibadah.kelola"]);
});

test("a draft announcement gets 409", async () => {
  setup({ admin: fakeAdmin({ source: { ...ANN, status: "draft" } }), waha: fakeWaha() });
  assert.equal((await post()).status, 409);
});

test("no group selected gets 409 with the fixed message", async () => {
  setup({ admin: fakeAdmin({ chat: null }), waha: fakeWaha() });
  const res = await post();
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "Grup WhatsApp belum dipilih.");
});

test("approved flyer is sent as a JPEG with the announcement text as caption and logged with sent_by", async () => {
  const admin = fakeAdmin(), waha = fakeWaha();
  setup({ admin, waha });
  assert.equal((await post()).status, 200);
  const [kind, chat, file, caption] = waha.sent[0];
  assert.deepEqual([kind, chat, file.mimetype, caption], ["image", "1@g.us", "image/jpeg", announcementGroupText(ANN)]);
  const jpeg = await sharp(Buffer.from(file.data, "base64")).metadata();
  assert.deepEqual([jpeg.format, jpeg.width], ["jpeg", 1600]);
  assert.deepEqual(admin.inserts[0], { kind: "group_post", source_table: "announcements", source_id: "a-1", chat_id: "1@g.us", status: "sent", error: null, sent_by: "editor-1" });
});

test("flyer without approved consent, hidden, or unpublished falls back to text only", async () => {
  for (const asset of [{ ...ASSET, consent_status: "pending" }, { ...ASSET, hidden_at: "2026-12-01T00:00:00Z" }, { ...ASSET, status: "draft" }]) {
    const waha = fakeWaha();
    setup({ admin: fakeAdmin({ asset }), waha });
    assert.equal((await post()).status, 200);
    assert.deepEqual(waha.sent, [["text", "1@g.us", announcementGroupText(ANN)]]);
  }
});

test("a second send within 60 seconds gets 409 and sends nothing", async () => {
  const waha = fakeWaha();
  setup({ admin: fakeAdmin({ recent: [{ id: "m-1" }] }), waha });
  assert.equal((await post()).status, 409);
  assert.equal(waha.sent.length, 0);
});

test("WAHA failure gets 502 with the fixed message and a failed log row", async () => {
  const admin = fakeAdmin();
  setup({ admin, waha: fakeWaha(true) });
  const res = await post();
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, "Gagal mengirim ke WhatsApp. Coba lagi nanti.");
  assert.equal(admin.inserts[0].status, "failed");
  assert.equal(admin.inserts[0].error, "WAHA down");
});

test("GET returns preview, flyer flag and last send with the sender name", async () => {
  setup({ admin: fakeAdmin({ last: [{ created_at: "2026-12-10T01:00:00Z", sent_by: "u-1" }] }), waha: null });
  const res = await route.GET(new Request("http://127.0.0.1/x?source_table=announcements&source_id=a-1"));
  assert.deepEqual(await res.json(), { preview: announcementGroupText(ANN), reminderPreview: reminderText(announcementGroupText(ANN)), petugas: [], hasImage: true, last: { created_at: "2026-12-10T01:00:00Z", sent_by_name: "Nama Uji" } });
});

test("dialog shows the preview and the last-sent line", async () => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  // Static render runs no effects, so hand the loaded preview in through the initialData seam.
  const seed = { preview: "*Pengumuman Uji*", reminderPreview: "📢 Mengingatkan kembali:\n*Pengumuman Uji*", petugas: [{ phone_masked: "***7890", name: "Budi Uji", roles: ["Pemusik"], contactIds: ["c-1"] }], hasImage: true, last: { created_at: "2026-12-10T01:00:00Z", sent_by_name: "Nama Uji" } };
  const { GroupPostDialog } = tsxLoader({
    react: React, "react/jsx-runtime": require("react/jsx-runtime"),
    "@/components/ui/modal": { Modal: ({ children }) => children, MODAL_BACKDROP: "" },
  })("src/components/staff/GroupPostDialog.tsx");
  const markup = renderToStaticMarkup(React.createElement(GroupPostDialog, { source: { table: "announcements", id: "a-1", title: "Pengumuman Uji" }, onClose() {}, onNotification() {}, initialData: seed }));
  for (const text of ["*Pengumuman Uji*", "Terakhir dikirim 10 Des 2026", "oleh Nama Uji", "Flyer ikut terkirim", "Kirim juga ke petugas", "Budi Uji · Pemusik · ***7890", "checked", 'aria-label="Pratinjau pesan"', "Kirim ke grup"]) assert.ok(markup.includes(text), text);
});

const EVT = { id: "e-1", title: "Kegiatan Uji", slug: "kegiatan-uji", summary: null, starts_at: "2026-12-20T02:00:00Z", ends_at: null, all_day: false, venue: null, status: "published", cover_asset_id: null };
const CONTACTS = [
  { id: "c-1", name: "Budi Uji", role: "Pemusik", phone: "6281234567890@c.us" },
  { id: "c-2", name: "Budi Uji", role: "Operator", phone: "6281234567890@c.us" },
  { id: "c-3", name: "Sari Uji", role: "Penerima Tamu", phone: "6281200001111@c.us" },
];
const evtBody = (extra = {}) => ({ source_table: "events", source_id: "e-1", ...extra });
const ALL = ["c-1", "c-2", "c-3"];
const failWith = (status) => new WahaError("gagal ke 6281234567890", status);

test("events: preview has the event link and masked petugas only; draft 409; needs konten.kelola", async () => {
  setup({ admin: fakeAdmin({ source: EVT, contacts: CONTACTS }), waha: null });
  const res = await route.GET(new Request("http://127.0.0.1/x?source_table=events&source_id=e-1"));
  const json = await res.json();
  assert.equal(json.preview, eventGroupText(EVT));
  assert.ok(json.preview.includes("/kegiatan/kegiatan-uji"));
  assert.deepEqual(json.petugas, [
    { phone_masked: "***7890", name: "Budi Uji", roles: ["Pemusik", "Operator"], contactIds: ["c-1", "c-2"] },
    { phone_masked: "***1111", name: "Sari Uji", roles: ["Penerima Tamu"], contactIds: ["c-3"] },
  ]);
  assert.ok(!JSON.stringify(json).includes("628123456"));
  assert.deepEqual(globalThis[G].asked, ["konten.kelola"]);
  setup({ admin: fakeAdmin({ source: { ...EVT, status: "draft" } }), waha: fakeWaha() });
  assert.equal((await post(evtBody())).status, 409);
  setup({ deny: "forbidden", admin: fakeAdmin({ source: EVT }), waha: fakeWaha() });
  assert.equal((await post(evtBody())).status, 403);
});

test("announcement preview has no petugas", async () => {
  setup({ admin: fakeAdmin({ contacts: CONTACTS }), waha: null });
  const json = await (await route.GET(new Request("http://127.0.0.1/x?source_table=announcements&source_id=a-1"))).json();
  assert.deepEqual(json.petugas, []);
});

test("petugas: one private message per phone after the group post, merged roles, opened with Shalom", async () => {
  const admin = fakeAdmin({ source: EVT, contacts: CONTACTS }), waha = fakeWaha();
  setup({ admin, waha });
  const res = await post(evtBody({ contact_ids: ALL }));
  assert.deepEqual(await res.json(), { success: true, petugas: { sent: 2, failed: 0 } });
  assert.equal(waha.sent.length, 3);
  assert.equal(waha.sent[0][1], "1@g.us");
  assert.ok(waha.sent[1][2].startsWith("Shalom, Budi Uji. Anda bertugas sebagai *Pemusik, Operator* pada kegiatan ini."));
  assert.deepEqual([waha.sent[1][1], waha.sent[2][1]], ["6281234567890@c.us", "6281200001111@c.us"]);
  const logged = admin.inserts.filter((i) => i.kind === "petugas");
  assert.deepEqual(logged[0], { kind: "petugas", source_table: "events", source_id: "e-1", contact_id: "c-1", chat_id: "6281234567890@c.us", status: "sent", error: null, sent_by: "editor-1" });
});

test("petugas: empty or foreign contact_ids send only to the group", async () => {
  for (const contact_ids of [[], undefined, ["zzz"]]) {
    const waha = fakeWaha();
    setup({ admin: fakeAdmin({ source: EVT, contacts: CONTACTS }), waha });
    const json = await (await post(evtBody({ contact_ids }))).json();
    assert.equal(waha.sent.length, 1);
    assert.deepEqual(json.petugas, { sent: 0, failed: 0 });
  }
});

test("petugas: group failure gives 502 and no private message or petugas row", async () => {
  const admin = fakeAdmin({ source: EVT, contacts: CONTACTS }), waha = fakeWaha(true);
  setup({ admin, waha });
  assert.equal((await post(evtBody({ contact_ids: ALL }))).status, 502);
  assert.equal(admin.inserts.filter((i) => i.kind === "petugas").length, 0);
});

test("petugas: after a network failure the rest are logged failed without calling WAHA; full phone never in error", async () => {
  const admin = fakeAdmin({ source: EVT, contacts: CONTACTS }), waha = fakeWaha(false, failWith(null));
  setup({ admin, waha });
  const json = await (await post(evtBody({ contact_ids: ALL }))).json();
  assert.deepEqual(json.petugas, { sent: 0, failed: 2 });
  const logged = admin.inserts.filter((i) => i.kind === "petugas");
  assert.equal(logged[0].error, "Pengiriman gagal");
  assert.equal(logged[1].error, "WAHA tidak terjangkau");
  assert.ok(logged.every((l) => l.status === "failed" && !String(l.error).includes("62812345")));
});

test("worship petugas use kind ibadah; too many contact_ids is 400", async () => {
  const waha = fakeWaha();
  setup({ admin: fakeAdmin({ source: { ...ANN, service_date: "2026-12-20", service_time: "09:00", title: "Ibadah Uji", service_type: "ibadah" }, contacts: CONTACTS }), waha });
  const r = await post({ source_table: "worship_services", source_id: "w-1", contact_ids: ["c-3"] }); assert.equal(r.status, 200, await r.text());
  assert.ok(waha.sent[1][2].includes("pada ibadah ini."));
  assert.equal((await post(evtBody({ contact_ids: Array(41).fill("x") }))).status, 400);
});

test("reminderText and petugasText reminder variants", () => {
  assert.equal(reminderText("📢 *INFO ADVENTIST PRIA:*\n\n_Kamis_"), "📢 Mengingatkan kembali:\n*INFO ADVENTIST PRIA:*\n\n_Kamis_");
  assert.equal(reminderText("*Judul*\nisi"), "📢 Mengingatkan kembali:\n*Judul*\nisi");
  const base = { name: "Budi", roles: ["Pemusik"], kind: "ibadah", groupText: "X" };
  assert.equal(petugasText({ ...base, reminder: true }), "Shalom, Budi. Mengingatkan kembali, Anda bertugas sebagai *Pemusik* pada ibadah ini.\n\nX");
  assert.equal(petugasText(base), "Shalom, Budi. Anda bertugas sebagai *Pemusik* pada ibadah ini.\n\nX");
});

test("reminder mode: group text is the reminder text, logged as group_post sent", async () => {
  const admin = fakeAdmin(), waha = fakeWaha();
  setup({ admin, waha });
  assert.equal((await post({ source_table: "announcements", source_id: "a-1", mode: "pengingat" })).status, 200);
  assert.equal(waha.sent[0][3], reminderText(announcementGroupText(ANN)));
  assert.ok(waha.sent[0][3].startsWith("📢 Mengingatkan kembali:\n*"));
  assert.equal(admin.inserts[0].kind, "group_post");
  assert.equal(admin.inserts[0].status, "sent");
});

test("reminder mode: petugas get the reminder opening with the normal group text", async () => {
  const admin = fakeAdmin({ source: EVT, contacts: CONTACTS }), waha = fakeWaha();
  setup({ admin, waha });
  assert.equal((await post(evtBody({ contact_ids: ALL, mode: "pengingat" }))).status, 200);
  assert.ok(waha.sent[0][2].startsWith("📢 Mengingatkan kembali:\n"));
  const priv = waha.sent[1][2];
  assert.ok(priv.startsWith("Shalom, Budi Uji. Mengingatkan kembali,"));
  assert.ok(!priv.includes("Mengingatkan kembali:"));
  assert.ok(priv.endsWith(eventGroupText(EVT)));
});

test("invalid mode gets 400 and nothing is sent", async () => {
  for (const mode of ["Pengingat", 1]) {
    const waha = fakeWaha();
    setup({ admin: fakeAdmin(), waha });
    const res = await post({ source_table: "announcements", source_id: "a-1", mode });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, "Format permintaan tidak valid.");
    assert.equal(waha.sent.length, 0);
  }
});

test("GET returns reminderPreview", async () => {
  setup({ admin: fakeAdmin(), waha: null });
  const json = await (await route.GET(new Request("http://127.0.0.1/x?source_table=announcements&source_id=a-1&mode=pengingat"))).json();
  assert.ok(json.reminderPreview.startsWith("📢 Mengingatkan kembali:"));
});

test("dialog defaults to reminder when previously sent, else normal", async () => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  const { GroupPostDialog } = tsxLoader({
    react: React, "react/jsx-runtime": require("react/jsx-runtime"),
    "@/components/ui/modal": { Modal: ({ children }) => children, MODAL_BACKDROP: "" },
  })("src/components/staff/GroupPostDialog.tsx");
  const render = (last) => renderToStaticMarkup(React.createElement(GroupPostDialog, { source: { table: "announcements", id: "a-1", title: "Uji" }, onClose() {}, onNotification() {},
    initialData: { preview: "*Biasa Uji*", reminderPreview: "📢 Mengingatkan kembali:\n*Biasa Uji*", hasImage: false, last } }));
  const sent = render({ created_at: "2026-12-10T01:00:00Z", sent_by_name: null }), fresh = render(null);
  assert.ok(sent.includes("Jenis kiriman") && sent.includes("Kirim sebagai pengingat") && sent.includes("Kirim biasa"));
  assert.match(sent, /<input[^>]*checked=""[^>]*value="pengingat"|<input[^>]*value="pengingat"[^>]*checked=""/);
  assert.ok(sent.includes("📢 Mengingatkan kembali:"));
  assert.match(fresh, /<input[^>]*checked=""[^>]*value="biasa"|<input[^>]*value="biasa"[^>]*checked=""/);
  assert.ok(!fresh.includes("📢 Mengingatkan kembali:"));
});
