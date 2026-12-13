import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { AdminError, adminFailure, parseRecipient, readJsonObject, requireJson, unwrap } from "@/lib/whatsapp/admin";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    await requirePermission(client, "hak_akses.kelola");
    const row = parseRecipient(await readJsonObject(request), true);
    if (!Object.keys(row).length) throw new AdminError("Tidak ada perubahan.", 400);
    const { id } = await context.params;
    return Response.json({ success: true, data: unwrap(await client.from("whatsapp_recipients").update(row).eq("id", id).select().single()) });
  } catch (error) {
    return adminFailure(error);
  }
}

export async function DELETE(_request: Request, context: Context): Promise<Response> {
  try {
    const client = await createServerSupabaseClient();
    await requirePermission(client, "hak_akses.kelola");
    const { id } = await context.params;
    const rows = unwrap(await client.from("whatsapp_recipients").delete().eq("id", id).select("id"));
    if (!rows.length) throw new AdminError("Data tidak ditemukan.", 404);
    return Response.json({ success: true });
  } catch (error) {
    return adminFailure(error);
  }
}
