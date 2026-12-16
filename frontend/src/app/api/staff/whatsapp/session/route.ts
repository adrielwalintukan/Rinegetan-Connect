import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { AdminError, adminFailure, gantiBot, readJsonObject, requireJson, unwrap } from "@/lib/whatsapp/admin";

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    await requirePermission(client, "hak_akses.kelola");
    if ((await readJsonObject(request)).action !== "ganti") throw new AdminError("Aksi tidak dikenal.", 400);
    const oldBot = await gantiBot(wahaFromEnv());
    // A group chosen before group_bot_id existed has no bot on record: record the old one (or a marker when
    // unknown) so the status route asks to reselect the group once the new number is connected.
    unwrap(await client.from("whatsapp_settings").update({ group_bot_id: oldBot ?? "tidak-diketahui" })
      .eq("id", 1).not("group_chat_id", "is", null).is("group_bot_id", null).select("id"));
    return Response.json({ success: true });
  } catch (error) {
    return adminFailure(error);
  }
}
