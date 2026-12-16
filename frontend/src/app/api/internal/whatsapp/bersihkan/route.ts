// P7-010: daily purge of expired petugas phone numbers. Vercel Cron calls it with `Authorization: Bearer <CRON_SECRET>`.
import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { GENERIC_ERROR_MESSAGE } from "@/lib/api/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

async function handle(request: Request): Promise<Response> {
  if (!authorised(request)) return Response.json({ error: "Tidak diizinkan." }, { status: 401 });
  let admin;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return Response.json({ error: "Layanan belum dikonfigurasi." }, { status: 503 });
  }
  try {
    const { data, error } = await admin.rpc("purge_expired_kontak_petugas");
    if (error) throw new Error("rpc failed");
    return Response.json({ success: true, data: { deleted: data ?? 0 } });
  } catch (error) {
    console.error("whatsapp/bersihkan failed:", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
