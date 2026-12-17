// frontend/tests/p7-002-access-matrix.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { ADMIN, EDITOR } from "./helpers/permissions.mjs";
import { accessErrorMessage, parseAccessAction, parseRoleAssignment, withViewRights } from "../src/lib/staff/access.mjs";

const load = tsxLoader({ "next/navigation": { useRouter: () => ({ refresh() {} }) } });
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

// Synthetic catalog and roles.
const permissions = [
  { code: "dasbor.lihat", module: "Dasbor", label: "Membuka Portal Staff", sensitive: false },
  { code: "konten.lihat", module: "Pengumuman dan Kegiatan", label: "Melihat", sensitive: false },
  { code: "konten.kelola", module: "Pengumuman dan Kegiatan", label: "Mengubah", sensitive: false },
  { code: "konten.hapus", module: "Pengumuman dan Kegiatan", label: "Menghapus", sensitive: false },
  { code: "pastoral.doa", module: "Pastoral", label: "Permohonan doa", sensitive: true },
];
const roles = [
  { code: "admin", name: "Superadmin", description: null, is_system: true },
  { code: "editor", name: "Editor konten", description: null, is_system: true },
  { code: "tim_uji", name: "Tim Uji", description: null, is_system: false },
];
const matrix = { admin: [], editor: ["dasbor.lihat", "konten.lihat", "konten.kelola"], tim_uji: ["dasbor.lihat"] };

const renderMatrix = () => {
  const { AccessMatrix } = load("src/components/staff/AccessMatrix.tsx");
  return renderToStaticMarkup(React.createElement(AccessMatrix, { roles, permissions, matrix }));
};

test("the Superadmin column is checked and locked", () => {
  const markup = renderMatrix();
  const admin = [...markup.matchAll(/<input[^>]*aria-label="Superadmin: [^"]*"[^>]*>/g)].map((m) => m[0]);
  assert.equal(admin.length, permissions.length);
  for (const box of admin) {
    assert.match(box, /checked=""/);
    assert.match(box, /disabled=""/);
  }
  assert.match(markup, /aria-label="Editor konten: Pengumuman dan Kegiatan - Mengubah"[^>]*checked=""/);
  assert.doesNotMatch(markup, /aria-label="Editor konten: Pengumuman dan Kegiatan - Menghapus"[^>]*checked=""/);
});

test("sensitive rights are marked and only non-system roles can be deleted", () => {
  const markup = renderMatrix();
  assert.match(markup, /Sensitif/);
  assert.match(markup, /aria-label="Hapus peran Tim Uji"/);
  assert.doesNotMatch(markup, /aria-label="Hapus peran Superadmin"/);
  assert.doesNotMatch(markup, /aria-label="Hapus peran Editor konten"/);
  assert.match(markup, /Buat peran/);
});

test("saving konten.hapus also sends konten.lihat and dasbor.lihat", () => {
  assert.deepEqual(withViewRights(["konten.hapus"], permissions), ["dasbor.lihat", "konten.hapus", "konten.lihat"]);
  assert.deepEqual(withViewRights(["pastoral.doa"], permissions), ["dasbor.lihat", "pastoral.doa"]);
  assert.match(read("components/staff/AccessMatrix.tsx"), /withViewRights\(/);
});

test("database guard codes become Indonesian messages", () => {
  assert.match(accessErrorMessage("last_superadmin"), /Superadmin aktif terakhir/);
  assert.match(accessErrorMessage("role_in_use"), /masih dipakai/);
  assert.match(accessErrorMessage("superadmin_only"), /Superadmin/);
  assert.match(accessErrorMessage("tidak_dikenal"), /coba lagi/i);
});

test("access and role requests are validated at the trust boundary", () => {
  assert.deepEqual(parseAccessAction({ action: "save", code: "tim_uji", permissions: ["konten.kelola"] }),
    { action: "save", code: "tim_uji", permissions: ["konten.kelola"] });
  assert.deepEqual(parseAccessAction({ action: "create", name: "  Tim Media  ", description: "" }),
    { action: "create", name: "Tim Media", description: null });
  for (const bad of [null, {}, { action: "drop" }, { action: "save", code: "X!", permissions: [] }, { action: "save", code: "tim", permissions: "konten" },
    { action: "create", name: "" }, { action: "create", name: "x".repeat(61) }, { action: "delete", code: "" }]) {
    assert.throws(() => parseAccessAction(bad), (error) => error.code === "validation_error", JSON.stringify(bad));
  }
  assert.deepEqual(parseRoleAssignment({ userId: "9d000000-0000-4000-8000-000000000001", roleCode: "pastoral" }),
    { userId: "9d000000-0000-4000-8000-000000000001", roleCode: "pastoral" });
  assert.throws(() => parseRoleAssignment({ userId: "x", roleCode: "pastoral" }), (error) => error.code === "validation_error");
});

test("routes check the right before any query and map guard codes", () => {
  const access = read("app/api/staff/access/route.ts");
  assert.match(access, /requirePermission\(client, "hak_akses\.kelola"\)/);
  for (const rpc of ["create_role", "update_role", "delete_role", "save_role_permissions"]) assert.ok(access.includes(`"${rpc}"`), rpc);
  assert.match(access, /accessErrorMessage/);
  const role = read("app/api/staff/role/route.ts");
  assert.match(role, /requirePermission\(client, "staf\.kelola"\)/);
  assert.match(role, /"assign_staff_role"/);
  const invite = read("app/api/staff/invite-editor/route.ts");
  assert.match(invite, /p_role_code: payload\.roleCode/);
  const lifecycle = read("lib/staff/lifecycle-route.ts");
  assert.match(lifecycle, /last_superadmin/);
  assert.match(lifecycle, /superadmin_only/);
});

test("the Hak Akses menu needs hak_akses.kelola", () => {
  const { StaffDashboard } = load("src/components/staff/StaffDashboard.tsx");
  const render = (perms, extra = {}) => renderToStaticMarkup(React.createElement(StaffDashboard, {
    userEmail: "staff@example.test", currentUserId: "staff-test", permissions: perms, roleName: "Peran Uji", initialTab: "dashboard",
    initialAnnouncements: [], initialEvents: [], initialSchedules: [], initialAuditLogs: [], ...extra,
  }));
  assert.match(render(ADMIN), /Hak Akses/);
  assert.doesNotMatch(render(EDITOR), /Hak Akses/);
  const tab = render(ADMIN, { initialTab: "akses", initialAccess: { roles, permissions, matrix } });
  assert.match(tab, /aria-label="Hapus peran Tim Uji"/);
});

test("Kelola Staf picks roles from the roles table and keeps Superadmin with Superadmin", () => {
  const { StaffManager } = load("src/components/staff/StaffManager.tsx");
  const member = (id, role, role_name) => ({ id, display_name: `Uji ${id}`, is_active: true, created_at: "2026-01-01T00:00:00Z", role, role_name });
  const render = (isSuperadmin) => renderToStaticMarkup(React.createElement(StaffManager, {
    currentUserId: "me", onNotification() {}, isSuperadmin,
    roles: roles.map(({ code, name }) => ({ code, name })),
    initialStaff: [member("a", "admin", "Superadmin"), member("b", "tim_uji", "Tim Uji")],
  }));
  const manager = render(false);
  assert.match(manager, /aria-label="Peran Uji b"/);
  assert.doesNotMatch(manager, /aria-label="Peran Uji a"/, "only Superadmin changes a Superadmin");
  assert.doesNotMatch(manager, /<option value="admin">/, "only Superadmin grants Superadmin");
  assert.match(manager, /aria-label="Peran staf baru"/);
  const superadmin = render(true);
  assert.match(superadmin, /aria-label="Peran Uji a"/);
  assert.match(superadmin, /aria-label="Nonaktifkan Uji a"/);
  assert.match(superadmin, /<option value="admin">Superadmin<\/option>/);
});

test("Hak Akses has one save bar instead of per-role Simpan buttons", () => {
  const markup = renderMatrix();
  const thead = markup.match(/<thead[\s\S]*?<\/thead>/)[0];
  assert.doesNotMatch(thead, /Simpan/);
  for (const role of roles) assert.ok(thead.includes(role.name), role.name);
  assert.doesNotMatch(markup, /Simpan hak/);
  const source = read("components/staff/AccessMatrix.tsx");
  for (const copy of ["Ada perubahan pada", "Batal", "Simpan perubahan", "sticky bottom-0", "belum disimpan", "sr-only"]) {
    assert.ok(source.includes(copy), copy);
  }
});

test("saveDirtyRoles saves in order and stops at the first failure", async () => {
  const { saveDirtyRoles } = load("src/components/staff/AccessMatrix.tsx");
  const dirty = ["r1", "r2", "r3"].map((code) => ({ code, name: code.toUpperCase(), description: null, is_system: false }));
  const called = [];
  const post = async (role) => {
    called.push(role.code);
    if (role.code === "r2") throw new Error("gagal");
    return { roles, permissions, matrix: { [role.code]: [] } };
  };
  const result = await saveDirtyRoles(dirty, post);
  assert.deepEqual(result.saved, ["r1"]);
  assert.equal(result.failed.code, "r2");
  assert.deepEqual(called, ["r1", "r2"]);
  assert.deepEqual(result.latest.matrix, { r1: [] });
});

test("mergeDraft keeps only roles the user changed; untouched roles follow the server", () => {
  const { mergeDraft } = load("src/components/staff/AccessMatrix.tsx");
  const old = { editor: ["a"], tim_uji: ["a"], baru: [] };
  const prev = { editor: ["a", "b"], tim_uji: ["a"], baru: [] }; // only editor edited
  const fresh = { roles: [{ code: "editor" }, { code: "tim_uji" }, { code: "baru" }], matrix: { editor: ["a"], tim_uji: ["a", "z"], baru: ["q"] } };
  const merged = mergeDraft(prev, old, fresh);
  assert.deepEqual(merged.editor, ["a", "b"]); // dirty: draft kept
  assert.deepEqual(merged.tim_uji, ["a", "z"]); // other admin's change not reverted
  assert.deepEqual(merged.baru, ["q"]);
  // Saved roles always take the server data, even if still dirty.
  assert.deepEqual(mergeDraft(prev, old, fresh, ["editor"]).editor, ["a"]);
});
