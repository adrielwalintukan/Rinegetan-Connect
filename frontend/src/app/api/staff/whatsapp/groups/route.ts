import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveAdmin } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, requireWaha, viaWaha } from "@/lib/whatsapp/admin";

export async function GET(): Promise<Response> {
  try {
    await requireActiveAdmin(await createServerSupabaseClient());
    const waha = requireWaha(wahaFromEnv());
    return Response.json({ groups: await viaWaha(waha, () => waha.listGroups()) });
  } catch (error) {
    return adminFailure(error);
  }
}
