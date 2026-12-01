import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { signLessonPdf } from "@/lib/courses/lesson-pdf";

// Redirects to a one-minute signed URL; the PDF bytes never pass through Vercel (4.5 MB response limit).
export async function GET(_request: Request, { params }: { params: Promise<{ lessonId: string }> }): Promise<Response> {
  const { lessonId } = await params;
  try {
    const url = await signLessonPdf({ session: await createServerSupabaseClient(), admin: createSupabaseAdminClient() }, lessonId);
    if (url) return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
  } catch {
    return new Response("PDF belum dapat dibuka. Silakan coba lagi.", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return new Response("PDF tidak ditemukan.", { status: 404, headers: { "Cache-Control": "no-store" } });
}
