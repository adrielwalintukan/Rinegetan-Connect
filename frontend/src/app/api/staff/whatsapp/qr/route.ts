import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, fetchQr } from "@/lib/whatsapp/admin";

export async function GET(): Promise<Response> {
  try {
    await requirePermission(await createServerSupabaseClient(), "hak_akses.kelola");
    const { mimetype, data } = await fetchQr(wahaFromEnv());
    return new Response(new Uint8Array(data), { headers: { "Content-Type": mimetype, "Cache-Control": "no-store" } });
  } catch (error) {
    return adminFailure(error);
  }
}
