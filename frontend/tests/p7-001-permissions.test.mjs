import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";
import { can, ENTITY_MODULE, TAB_PERMISSION } from "../src/lib/staff/permissions.mjs";
import { assertCanDeletePermanently, assertCanMutateStatus, SUPPORTED_ENTITIES } from "../src/lib/staff/content-mutations.mjs";
import { EDITOR } from "./helpers/permissions.mjs";

const root = resolve(import.meta.dirname, "..");
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

test("can() only grants listed codes", () => {
  assert.equal(can(["konten.lihat"], "konten.lihat"), true);
  assert.equal(can(["konten.lihat"], "konten.hapus"), false);
  assert.equal(can(undefined, "konten.lihat"), false);
});

test("every content entity and every Portal Staff tab maps to a right", () => {
  assert.equal(ENTITY_MODULE.worship_services, "ibadah");
  assert.equal(ENTITY_MODULE.announcements, "konten");
  assert.equal(ENTITY_MODULE.church_assignments, "jemaat");
  for (const entity of SUPPORTED_ENTITIES) assert.ok(ENTITY_MODULE[entity], `${entity} has a module`);
  const tabs = read("src/components/staff/StaffDashboard.tsx").match(/export type TabType =([^;]+);/)[1].match(/"[a-z]+"/g).map((t) => t.slice(1, -1));
  for (const tab of tabs) assert.ok(TAB_PERMISSION[tab], `tab ${tab} has a right`);
});

test("content checks use the entity's module", () => {
  assert.doesNotThrow(() => assertCanMutateStatus(EDITOR, "worship_services"));
  assert.throws(() => assertCanDeletePermanently(EDITOR, "worship_services"), (error) => error.code === "forbidden");
  assert.doesNotThrow(() => assertCanDeletePermanently([...EDITOR, "ibadah.hapus"], "worship_services"));
  assert.throws(() => assertCanMutateStatus(["konten.kelola"], "worship_services"), (error) => error.code === "forbidden");
});

test("the server no longer decides by role name", () => {
  assert.doesNotMatch(read("src/lib/staff/server.ts"), /requireActiveAdmin/);
  for (const file of [...walk(resolve(root, "src/app/api")), ...walk(resolve(root, "src/lib"))]) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /role\s*[!=]==\s*"(admin|editor)"/, file);
  }
});

test("staff routes that write files check the module right before any query", () => {
  // A service-role client skips RLS, so the route itself is the only gate.
  for (const file of walk(resolve(root, "src/app/api/staff"))) {
    const source = readFileSync(file, "utf8");
    if (source.includes("createSupabaseAdminClient")) assert.match(source, /requirePermission\(/, file);
  }
  assert.match(read("src/app/api/staff/courses/attachment/route.ts"), /requirePermission\(session, "pelajaran\.kelola"\)/);
  for (const route of ["media/album-download", "media/consent", "media/upload"]) {
    assert.match(read(`src/app/api/staff/${route}/route.ts`), /requirePermission\(client, "media\.kelola"\)/, route);
  }
});

function read(file) {
  return readFileSync(resolve(root, file), "utf8");
}
