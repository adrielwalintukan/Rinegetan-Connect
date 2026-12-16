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
const { announcementGroupText } = await import("../src/lib/whatsapp/messages.mjs");

const PNG = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#336699" } }).png().toBuffer();
const ANN = { id: "a-1", title: "Pengumuman Uji", summary: "Ringkasan uji.", body: null, status: "published", cover_asset_id: "m-1" };
const ASSET = { storage_path: "flyer.png", status: "published", consent_status: "approved", hidden_at: null };

// Chainable stand-in: each table resolves to a canned result and every insert is recorded.
function fakeAdmin({ source = ANN, asset = ASSET, chat = "1@g.us", recent = [], last = [], download = true } = {}) {
  const inserts = [];
  const results = {
    announcements: source, worship_services: source, media_assets: asset, whatsapp_settings: { group_chat_id: chat },
    profiles: { display_name: "Nama Uji" },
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
const fakeWaha = (fail = false) => {
  const sent = [];
  return { sent, sendText: async (...a) => { if (fail) throw new Error("WAHA down"); sent.push(["text", ...a]); }, sendImage: async (...a) => { if (fail) throw new Error("WAHA down"); sent.push(["image", ...a]); } };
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
  assert.deepEqual(await res.json(), { preview: announcementGroupText(ANN), hasImage: true, last: { created_at: "2026-12-10T01:00:00Z", sent_by_name: "Nama Uji" } });
});

test("dialog shows the preview and the last-sent line", async () => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  // Static render runs no effects, so hand the loaded preview in through the initialData seam.
  const seed = { preview: "*Pengumuman Uji*", hasImage: true, last: { created_at: "2026-12-10T01:00:00Z", sent_by_name: "Nama Uji" } };
  const { GroupPostDialog } = tsxLoader({
    react: React, "react/jsx-runtime": require("react/jsx-runtime"),
    "@/components/ui/modal": { Modal: ({ children }) => children, MODAL_BACKDROP: "" },
  })("src/components/staff/GroupPostDialog.tsx");
  const markup = renderToStaticMarkup(React.createElement(GroupPostDialog, { source: { table: "announcements", id: "a-1", title: "Pengumuman Uji" }, onClose() {}, onNotification() {}, initialData: seed }));
  for (const text of ["*Pengumuman Uji*", "Terakhir dikirim 10 Des 2026", "oleh Nama Uji", "Flyer pengumuman ikut terkirim", 'aria-label="Pratinjau pesan"', "Kirim ke grup"]) assert.ok(markup.includes(text), text);
});
