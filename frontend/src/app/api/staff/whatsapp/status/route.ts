import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveAdmin } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, whatsappStatus } from "@/lib/whatsapp/admin";

export async function GET(): Promise<Response> {
  try {
    await requireActiveAdmin(await createServerSupabaseClient());
    return Response.json(await whatsappStatus(wahaFromEnv()));
  } catch (error) {
    return adminFailure(error);
  }
}
