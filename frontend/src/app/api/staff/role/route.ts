import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StaffAccessError, requirePermission } from "@/lib/staff/server";
import { accessErrorMessage, accessErrorStatus, parseRoleAssignment } from "@/lib/staff/access";

const fail = (code: string) => Response.json({ error: code, message: accessErrorMessage(code) }, { status: accessErrorStatus(code) });

/** Kelola Staf: change one account's role (assign_staff_role keeps the Superadmin guards). */
export async function POST(request: Request) {
  try {
    const client = await createServerSupabaseClient();
    await requirePermission(client, "staf.kelola");
    const input = parseRoleAssignment(await request.json());

    const { error } = await client.rpc("assign_staff_role", { p_user_id: input.userId, p_role_code: input.roleCode });
    if (error) {
      if (accessErrorStatus(error.message) === 502) console.error("assign_staff_role failed:", error);
      return fail(error.message);
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof StaffAccessError) {
      return error.code === "not_authenticated" ? Response.json({ error: "unauthenticated" }, { status: 401 }) : fail("forbidden");
    }
    if (error instanceof SyntaxError || (error as { code?: string })?.code === "validation_error") return fail("validation_error");
    console.error("assign_staff_role failed:", error);
    return fail("unexpected");
  }
}
