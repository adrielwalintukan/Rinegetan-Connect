import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, whatsappStatus } from "@/lib/whatsapp/admin";

export async function GET(): Promise<Response> {
  try {
    await requirePermission(await createServerSupabaseClient(), "hak_akses.kelola");
    return Response.json(await whatsappStatus(wahaFromEnv()));
  } catch (error) {
    return adminFailure(error);
  }
}
