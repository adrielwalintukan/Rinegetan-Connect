import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, readJsonObject, requireId, requireJson, sendTestMessage } from "@/lib/whatsapp/admin";

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    const admin = await requirePermission(client, "hak_akses.kelola");
    const id = requireId(await readJsonObject(request), "recipient_id");
    await sendTestMessage(client, wahaFromEnv(), id, admin.user.id);
    return Response.json({ success: true });
  } catch (error) {
    return adminFailure(error);
  }
}
