import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveStaff } from "@/lib/staff/server";
import { PublicFormError } from "./public-form";
import { deletePastoralRow, type pastoralPermissions } from "./pastoral-admin";
import { staffAccessResponse } from "@/lib/courses/import-actions";
import { GENERIC_ERROR_MESSAGE, publicErrorMessage } from "@/lib/api/errors";

export function pastoralDelete(table: keyof typeof pastoralPermissions) {
  return async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
    try {
      if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
        return Response.json({ error: "Format permintaan tidak valid." }, { status: 415 });
      const client = await createServerSupabaseClient();
      const staff = await requireActiveStaff(client);
      await deletePastoralRow(client, table, (await context.params).id, staff.permissions);
      return Response.json({ success: true });
    } catch (error) {
      const denied = staffAccessResponse(error);
      if (denied) return denied;
      if (error instanceof PublicFormError) return Response.json({ error: publicErrorMessage(error) }, { status: error.status });
      return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
    }
  };
}
