import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveAdmin } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, readJsonObject, requireId, requireJson, retryMessage } from "@/lib/whatsapp/admin";

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    const admin = await requireActiveAdmin(client);
    const id = requireId(await readJsonObject(request), "message_id");
    await retryMessage(client, wahaFromEnv(), id, admin.id);
    return Response.json({ success: true });
  } catch (error) {
    return adminFailure(error);
  }
}
