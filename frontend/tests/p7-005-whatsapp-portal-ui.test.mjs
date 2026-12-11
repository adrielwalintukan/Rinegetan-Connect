// frontend/tests/p7-005-whatsapp-portal-ui.test.mjs
// Synthetic names only; no real congregation members.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

test("WhatsApp tab is admin-only in page, dashboard and sidebar", () => {
  const page = read("app/staff/(protected)/page.tsx");
  assert.match(page, /rawTab === "whatsapp"\) && staff\.role !== "admin" \? "announcements"/);
  assert.match(page, /staff\.role !== "admin"\) return \{ settings: null/);
  const dashboard = read("components/staff/StaffDashboard.tsx");
  assert.match(dashboard, /role === "admin" \? \(\[[^\]]*"whatsapp"/);
  assert.match(dashboard, /role === "admin" \? \[[\s\S]*id: "whatsapp" as TabType, label: "WhatsApp"/);
  assert.match(dashboard, /tabId === "whatsapp"\) && role !== "admin"/);
  assert.match(read("components/staff/StaffSidebar.tsx"), /"staff", "whatsapp"/);
});

async function render(props) {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  const { WhatsAppManager } = tsxLoader({})("src/components/staff/WhatsAppManager.tsx");
  return renderToStaticMarkup(React.createElement(WhatsAppManager, { initialSettings: null, initialRecipients: [], initialFailures: [], onNotification() {}, ...props }));
}

test("manager renders status, group picker, recipients with three checkboxes and failures", async () => {
  const markup = await render({
    initialStatus: { configured: true, status: "WORKING", me: "Nomor Uji" },
    initialSettings: { group_chat_id: "1@g.us", group_name: "Grup Uji" },
    initialRecipients: [{ id: "r1", name: "Nama A", phone: "6281234567890@c.us", active: true, notify_prayer: true, notify_visit: false, notify_study_interest: false }],
    initialFailures: [{ id: "m1", source_table: "prayer_requests", recipient_id: "r1", error: "WAHA down", created_at: "2026-12-10T01:00:00Z" }],
  });
  for (const text of ["Terhubung", "Grup WhatsApp jemaat", "Grup Uji", "0812-3456-7890", "Kirim ulang", "Doa · Nama A", "WAHA down", "10 Des 2026", "WITA",
    'aria-label="Doa untuk Nama A"', 'aria-label="Kunjungan untuk Nama A"', 'aria-label="Minat belajar untuk Nama A"', 'aria-label="Aktif untuk Nama A"', 'for="wa-name"', 'for="wa-phone"']) {
    assert.ok(markup.includes(text), text);
  }
});

test("NOT_CONFIGURED points to the ops README", async () => {
  const markup = await render({ initialStatus: { configured: false, status: "NOT_CONFIGURED", me: null } });
  assert.ok(markup.includes("WhatsApp belum dikonfigurasi"));
  assert.ok(markup.includes("ops/whatsapp/README.md"));
});

test("effects do not depend on the parent's per-render onNotification", () => {
  const src = read("components/staff/WhatsAppManager.tsx");
  assert.match(src, /\}, \[working\]\);/);
  assert.match(src, /\}, \[initialStatus\]\);/);
  assert.doesNotMatch(src, /\[working, onNotification\]/);
});
