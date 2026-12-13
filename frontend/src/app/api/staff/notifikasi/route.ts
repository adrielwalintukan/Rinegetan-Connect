// P5-004: Portal Staff view of push delivery (GET) and "Kirim sekarang" (POST).
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requirePermission, StaffAccessError } from "@/lib/staff/server";
import { dispatchNow } from "@/lib/notifications/dispatch";
import { vapidFromEnv } from "@/lib/notifications/sender";
import { GENERIC_ERROR_MESSAGE } from "@/lib/api/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const denied = (error: unknown) =>
  error instanceof StaffAccessError
    ? Response.json(
        { error: error.code === "not_authenticated" ? "Sesi berakhir. Silakan masuk kembali." : "Hanya staff aktif yang dapat membuka notifikasi." },
        { status: error.code === "not_authenticated" ? 401 : 403 },
      )
    : null;

export async function GET(): Promise<Response> {
  try {
    await requirePermission(await createServerSupabaseClient(), "notifikasi.kelola");
    const stats = await createSupabaseAdminClient().rpc("notification_stats");
    if (stats.error) throw new Error("notification_stats_failed");
    return Response.json({ success: true, data: { configured: vapidFromEnv(process.env) !== null, ...stats.data } });
  } catch (error) {
    const response = denied(error);
    if (response) return response;
    console.error("staff/notifikasi GET failed:", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
  }
}

export async function POST(): Promise<Response> {
  try {
    await requirePermission(await createServerSupabaseClient(), "notifikasi.kelola");
    const summary = await dispatchNow();
    if (!summary) return Response.json({ error: "Kunci notifikasi belum diisi di server." }, { status: 503 });
    return Response.json({ success: true, data: summary });
  } catch (error) {
    const response = denied(error);
    if (response) return response;
    console.error("staff/notifikasi POST failed:", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
  }
}
