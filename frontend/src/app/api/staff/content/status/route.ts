import { after } from "next/server";
import { sendPendingNotifications } from "@/lib/notifications/dispatch";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveStaff, StaffAccessError } from "@/lib/staff/server";
import { executeStatusChange } from "@/lib/staff/content-mutations";
import { triggerPublicRevalidation } from "@/lib/public/queries";
import { publicErrorMessage } from "@/lib/api/errors";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { entityType, id, status } = body;

    if (!entityType || !id || !status) {
      return Response.json({ error: "missing_fields" }, { status: 400 });
    }

    const client = await createServerSupabaseClient();
    const staff = await requireActiveStaff(client);

    const updated = await executeStatusChange(client, {
      permissions: staff.permissions,
      entityType,
      id,
      newStatus: status,
    });

    await triggerPublicRevalidation(entityType);
    // Publishing puts a row in the notification outbox; send it now instead of waiting for the daily cron.
    after(sendPendingNotifications);

    return Response.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof StaffAccessError) {
      return Response.json(
        { error: error.code },
        { status: error.code === "not_authenticated" ? 401 : 403 }
      );
    }
    console.error("content/status failed:", error);
    return Response.json({ error: publicErrorMessage(error) }, { status: 400 });
  }
}
