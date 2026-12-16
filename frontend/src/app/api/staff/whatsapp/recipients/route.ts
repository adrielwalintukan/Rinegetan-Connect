import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { adminFailure, parseRecipient, readJsonObject, requireJson, unwrap } from "@/lib/whatsapp/admin";

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    await requirePermission(client, "hak_akses.kelola");
    const row = parseRecipient(await readJsonObject(request), false);
    return Response.json({ success: true, data: unwrap(await client.from("whatsapp_recipients").insert(row).select().single()) });
  } catch (error) {
    return adminFailure(error);
  }
}
