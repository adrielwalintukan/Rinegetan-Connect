import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StaffAccessError, requirePermission } from "@/lib/staff/server";
import { accessErrorMessage, accessErrorStatus, loadAccessData, parseAccessAction } from "@/lib/staff/access";

// Hak Akses tab: every change goes through a P7-002 database function that checks the right and audits it.
const fail = (code: string) => Response.json({ error: code, message: accessErrorMessage(code) }, { status: accessErrorStatus(code) });

export async function POST(request: Request) {
  try {
    const client = await createServerSupabaseClient();
    await requirePermission(client, "hak_akses.kelola");
    const input = parseAccessAction(await request.json());

    const { error } =
      input.action === "create"
        ? await client.rpc("create_role", { p_name: input.name, p_description: input.description })
        : input.action === "update"
          ? await client.rpc("update_role", { p_code: input.code, p_name: input.name, p_description: input.description })
          : input.action === "delete"
            ? await client.rpc("delete_role", { p_code: input.code })
            : await client.rpc("save_role_permissions", { p_code: input.code, p_permissions: input.permissions });
    if (error) {
      if (accessErrorStatus(error.message) === 502) console.error("access change failed:", error);
      return fail(error.message);
    }

    const data = await loadAccessData(client);
    return data ? Response.json({ data }) : fail("reload_failed");
  } catch (error) {
    if (error instanceof StaffAccessError) {
      return error.code === "not_authenticated" ? Response.json({ error: "unauthenticated" }, { status: 401 }) : fail("forbidden");
    }
    if (error instanceof SyntaxError || (error as { code?: string })?.code === "validation_error") return fail("validation_error");
    console.error("access change failed:", error);
    return fail("unexpected");
  }
}
