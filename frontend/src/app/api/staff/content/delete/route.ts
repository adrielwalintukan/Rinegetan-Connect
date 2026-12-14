import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveStaff, StaffAccessError } from "@/lib/staff/server";
import { executePermanentDelete } from "@/lib/staff/content-mutations";
import { triggerPublicRevalidation } from "@/lib/public/queries";
import { publicErrorMessage } from "@/lib/api/errors";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { entityType, id, reason } = body;

    if (!entityType || !id || !reason) {
      return Response.json({ error: "missing_fields" }, { status: 400 });
    }

    const client = await createServerSupabaseClient();
    // The entity's module decides (konten.hapus, ibadah.hapus, ...); RLS checks the same right.
    const staff = await requireActiveStaff(client);

    const result = await executePermanentDelete(client, {
      permissions: staff.permissions,
      entityType,
      id,
      reason,
    });

    await triggerPublicRevalidation(entityType);

    return Response.json({ success: true, data: result }, { status: 200 });
  } catch (error) {
    if (error instanceof StaffAccessError) {
      return Response.json(
        { error: error.code },
        { status: error.code === "not_authenticated" ? 401 : 403 }
      );
    }
    console.error("content/delete failed:", error);
    return Response.json({ error: publicErrorMessage(error) }, { status: 400 });
  }
}
