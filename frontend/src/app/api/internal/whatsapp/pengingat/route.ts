// P8-003: daily automatic WhatsApp reminders (H-1, 06.00 WITA). Vercel Cron calls it with `Authorization: Bearer <CRON_SECRET>`.
import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { runAutoReminders } from "@/lib/whatsapp/auto-reminder";
import { GENERIC_ERROR_MESSAGE } from "@/lib/api/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  const waha = wahaFromEnv();
  if (!waha) return Response.json({ error: "Layanan belum dikonfigurasi." }, { status: 503 });
  try {
    return Response.json({ success: true, data: await runAutoReminders(admin, waha) });
  } catch (error) {
    console.error("whatsapp/pengingat failed:", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
