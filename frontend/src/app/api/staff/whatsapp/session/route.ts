import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { AdminError, adminFailure, gantiBot, readJsonObject, requireJson } from "@/lib/whatsapp/admin";

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    await requirePermission(await createServerSupabaseClient(), "hak_akses.kelola");
    if ((await readJsonObject(request)).action !== "ganti") throw new AdminError("Aksi tidak dikenal.", 400);
    await gantiBot(wahaFromEnv());
    return Response.json({ success: true });
  } catch (error) {
    return adminFailure(error);
  }
}
