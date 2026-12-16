import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, whatsappStatus } from "@/lib/whatsapp/admin";

export async function GET(): Promise<Response> {
  try {
    const client = await createServerSupabaseClient();
    await requirePermission(client, "hak_akses.kelola");
    const { data } = await client.from("whatsapp_settings").select("group_chat_id, group_bot_id").eq("id", 1).maybeSingle();
    return Response.json(await whatsappStatus(wahaFromEnv(), data));
  } catch (error) {
    return adminFailure(error);
  }
}
