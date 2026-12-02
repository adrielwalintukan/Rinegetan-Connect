import type { SupabaseClient, User } from "@supabase/supabase-js";

export class StaffAccessError extends Error {
  code: "not_authenticated" | "not_staff" | "forbidden";

  constructor(code: "not_authenticated" | "not_staff" | "forbidden") {
    super(code);
    this.name = "StaffAccessError";
    this.code = code;
  }
}

export type ActiveStaff = {
  user: User;
  /** Role code, e.g. "admin" (Superadmin) or "editor" (Editor konten). */
  role: string;
  /** Display name of the role. */
  roleName: string;
  /** The account's rights ('modul.aksi'), as granted by the database. */
  permissions: string[];
};

export const requireActiveStaff = async (
  client: SupabaseClient,
): Promise<ActiveStaff> => {
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError || !user) {
    throw new StaffAccessError("not_authenticated");
  }

  // my_permissions() is empty for an inactive account or one without a role.
  const [roleResult, permissionResult] = await Promise.all([
    client
      .from("staff_roles")
      .select("role, roles(name)")
      .eq("user_id", user.id)
      .maybeSingle(),
    client.rpc("my_permissions"),
  ]);

  const permissions: string[] = Array.isArray(permissionResult.data) ? permissionResult.data : [];
  const role = roleResult.data?.role;
  if (roleResult.error || permissionResult.error || !role || !permissions.includes("dasbor.lihat")) {
    throw new StaffAccessError("not_staff");
  }

  const roles = roleResult.data?.roles as { name?: string } | { name?: string }[] | null | undefined;
  const roleName = (Array.isArray(roles) ? roles[0]?.name : roles?.name) ?? role;
  return { user, role, roleName, permissions };
};

/** Active staff holding the given right, else StaffAccessError("forbidden"). */
export const requirePermission = async (
  client: SupabaseClient,
  code: string,
): Promise<ActiveStaff> => {
  const staff = await requireActiveStaff(client);
  if (!staff.permissions.includes(code)) {
    throw new StaffAccessError("forbidden");
  }
  return staff;
};
