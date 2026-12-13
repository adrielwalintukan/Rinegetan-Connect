// Hak Akses: roles, the permission catalog and the matrix. The database functions (P7-002) enforce every rule;
// this module validates requests, mirrors the auto-added view rights for the UI, and words the guard codes.

const ROLE_CODE = /^[a-z][a-z0-9_]{1,39}$/;
const PERMISSION_CODE = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Guard codes raised by the database, in the words staff read. */
const ACCESS_MESSAGES = {
  forbidden: "Peran Anda tidak memiliki hak untuk tindakan ini.",
  validation_error: "Data belum lengkap atau tidak valid.",
  role_exists: "Nama peran itu sudah dipakai.",
  role_unknown: "Peran tidak ditemukan. Muat ulang halaman.",
  role_locked: "Peran Superadmin tidak dapat diubah.",
  role_system: "Peran bawaan sistem tidak dapat dihapus.",
  role_in_use: "Peran masih dipakai akun staf. Pindahkan akun itu ke peran lain dulu.",
  permission_unknown: "Ada hak akses yang tidak dikenal. Muat ulang halaman.",
  permission_locked: "Hak mengatur hak akses hanya untuk Superadmin.",
  cannot_change_self: "Anda tidak dapat mengubah peran Anda sendiri.",
  superadmin_only: "Hanya Superadmin yang dapat mengatur akun Superadmin.",
  last_superadmin: "Superadmin aktif terakhir tidak dapat dinonaktifkan, dihapus, atau diturunkan.",
  target_not_found: "Akun staf tidak ditemukan.",
};

/** @param {string | null | undefined} code */
export function accessErrorMessage(code) {
  return ACCESS_MESSAGES[/** @type {keyof typeof ACCESS_MESSAGES} */ (code)] ?? "Perubahan belum tersimpan. Silakan coba lagi.";
}

/** HTTP status for a guard code. @param {string | null | undefined} code */
export function accessErrorStatus(code) {
  if (code === "forbidden" || code === "superadmin_only" || code === "permission_locked" || code === "role_locked") return 403;
  if (code === "role_unknown" || code === "target_not_found") return 404;
  if (code === "role_exists" || code === "role_in_use" || code === "role_system" || code === "last_superadmin" || code === "cannot_change_self") return 409;
  if (code === "validation_error" || code === "permission_unknown") return 400;
  return 502;
}

/**
 * Mirrors save_role_permissions: every role opens the portal, and a right in a module brings that module's .lihat.
 * @param {string[]} codes @param {{ code: string }[]} catalog @returns {string[]}
 */
export function withViewRights(codes, catalog) {
  const known = new Set(catalog.map((p) => p.code));
  const result = new Set(codes);
  if (known.has("dasbor.lihat")) result.add("dasbor.lihat");
  for (const code of codes) {
    const view = `${code.split(".")[0]}.lihat`;
    if (known.has(view)) result.add(view);
  }
  return [...result].sort();
}

const fail = () => {
  const error = new Error("validation_error");
  /** @type {any} */ (error).code = "validation_error";
  return error;
};
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
/** @param {unknown} value @param {number} max */
const name = (value, max) => {
  if (typeof value !== "string" || value.trim().length < 1 || value.trim().length > max) throw fail();
  return value.trim();
};
/** @param {unknown} value */
const description = (value) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.trim().length > 300) throw fail();
  return value.trim() || null;
};
/** @param {unknown} value */
const roleCode = (value) => {
  if (typeof value !== "string" || !ROLE_CODE.test(value)) throw fail();
  return value;
};

/**
 * @param {unknown} body
 * @returns {{ action: "create", name: string, description: string | null }
 *   | { action: "update", code: string, name: string, description: string | null }
 *   | { action: "delete", code: string }
 *   | { action: "save", code: string, permissions: string[] }}
 */
export function parseAccessAction(body) {
  if (!isRecord(body)) throw fail();
  switch (body.action) {
    case "create":
      return { action: "create", name: name(body.name, 60), description: description(body.description) };
    case "update":
      return { action: "update", code: roleCode(body.code), name: name(body.name, 60), description: description(body.description) };
    case "delete":
      return { action: "delete", code: roleCode(body.code) };
    case "save": {
      const list = body.permissions;
      if (!Array.isArray(list) || list.length > 100 || list.some((code) => typeof code !== "string" || !PERMISSION_CODE.test(code))) throw fail();
      return { action: "save", code: roleCode(body.code), permissions: [...new Set(/** @type {string[]} */ (list))] };
    }
    default:
      throw fail();
  }
}

/** @param {unknown} body @returns {{ userId: string, roleCode: string }} */
export function parseRoleAssignment(body) {
  if (!isRecord(body) || typeof body.userId !== "string" || !UUID.test(body.userId)) throw fail();
  return { userId: body.userId, roleCode: roleCode(body.roleCode) };
}

/**
 * Roles, catalog and matrix for the Hak Akses tab; null when any read fails.
 * @param {import('@supabase/supabase-js').SupabaseClient} client
 */
export async function loadAccessData(client) {
  try {
    const [roles, permissions, links] = await Promise.all([
      client.from("roles").select("code, name, description, is_system").order("position"),
      client.from("permissions").select("code, module, label, sensitive").order("position"),
      client.from("role_permissions").select("role_code, permission_code"),
    ]);
    if (roles.error || permissions.error || links.error) return null;
    /** @type {Record<string, string[]>} */
    const matrix = Object.fromEntries((roles.data ?? []).map((role) => [role.code, []]));
    for (const link of links.data ?? []) matrix[link.role_code]?.push(link.permission_code);
    return { roles: roles.data ?? [], permissions: permissions.data ?? [], matrix };
  } catch {
    return null;
  }
}
