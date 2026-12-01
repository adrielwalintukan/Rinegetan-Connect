// P5-004: the scheduled sender. Vercel Cron calls it with `Authorization: Bearer <CRON_SECRET>`.
import { timingSafeEqual } from "node:crypto";
import { dispatchNow } from "@/lib/notifications/dispatch";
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
  try {
    const summary = await dispatchNow();
    if (!summary) return Response.json({ error: "Layanan notifikasi belum dikonfigurasi." }, { status: 503 });
    return Response.json({ success: true, data: summary });
  } catch (error) {
    console.error("notifikasi/kirim failed:", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
