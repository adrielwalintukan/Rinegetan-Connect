import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { AdminError, adminFailure, currentBotId, parseGroup, readJsonObject, requireJson, unwrap } from "@/lib/whatsapp/admin";

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    const admin = await requirePermission(client, "hak_akses.kelola");
    const group = parseGroup(await readJsonObject(request));
    const rows = unwrap(await client.from("whatsapp_settings")
      .update({ ...group, group_bot_id: await currentBotId(wahaFromEnv()), updated_by: admin.user.id, updated_at: new Date().toISOString() }).eq("id", 1).select("id"));
    if (!rows.length) throw new AdminError("Pengaturan WhatsApp tidak ditemukan.", 404);
    return Response.json({ success: true });
  } catch (error) {
    return adminFailure(error);
  }
}
