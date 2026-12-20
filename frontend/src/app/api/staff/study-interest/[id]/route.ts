import { pastoralDelete } from "@/lib/forms/pastoral-delete";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveStaff } from "@/lib/staff/server";
import { StudyInterestError } from "@/lib/forms/study-interest";
import { parseLeadStatus, updateLeadStatus } from "@/lib/forms/study-interest-admin";
import { staffAccessResponse } from "@/lib/courses/import-actions";
import { GENERIC_ERROR_MESSAGE, publicErrorMessage } from "@/lib/api/errors";

type Context = { params: Promise<{ id: string }> };

export const DELETE = pastoralDelete("study_interest_leads");

export async function PATCH(request: Request, context: Context): Promise<Response> {
  try {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return Response.json({ error: "Format permintaan tidak valid." }, { status: 415 });
    }
    // Authenticate before reading the body so anonymous callers cannot make the server parse it.
    const client = await createServerSupabaseClient();
    const staff = await requireActiveStaff(client);
    let input: unknown;
    try { input = await request.json(); } catch { return Response.json({ error: "Format permintaan tidak valid." }, { status: 400 }); }
    const status = parseLeadStatus(input);
    return Response.json({ success: true, data: await updateLeadStatus(client, (await context.params).id, status, staff.permissions) });
  } catch (error) {
    const denied = staffAccessResponse(error);
    if (denied) return denied;
    if (error instanceof StudyInterestError) return Response.json({ error: publicErrorMessage(error) }, { status: error.status });
    return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
  }
}
