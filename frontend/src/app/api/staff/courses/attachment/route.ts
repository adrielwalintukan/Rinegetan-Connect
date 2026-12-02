import { revalidatePath, revalidateTag } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requirePermission, StaffAccessError } from "@/lib/staff/server";
import { CourseMutationError } from "@/lib/courses/mutations";
import { attachLessonPdf, parseAttachInput, removeLessonPdf } from "@/lib/courses/lesson-pdf";
import { publicErrorMessage } from "@/lib/api/errors";
import { invalidateCourseReader } from "@/lib/courses/revalidation";

// POST { lessonId, path, source } attaches a PDF already uploaded to Storage; DELETE { lessonId } removes it.
async function handle(request: Request, action: "attach" | "remove"): Promise<Response> {
  try {
    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return Response.json({ error: "Format permintaan tidak valid." }, { status: 400 });
    }
    const session = await createServerSupabaseClient();
    // The service-role client below skips RLS, so the right is checked here first.
    await requirePermission(session, "pelajaran.kelola");
    const clients = { session, admin: createSupabaseAdminClient() };
    const data = action === "attach"
      ? await attachLessonPdf(clients, parseAttachInput(input))
      : await removeLessonPdf(clients, String((input as { lessonId?: unknown } | null)?.lessonId ?? ""));
    try {
      invalidateCourseReader({ revalidateTag, revalidatePath });
    } catch {
      return Response.json({ success: true, data, warning: "PDF tersimpan, tetapi penyegaran tampilan publik belum berhasil. Silakan periksa kembali beberapa saat lagi." });
    }
    return Response.json({ success: true, data });
  } catch (error) {
    if (error instanceof StaffAccessError) {
      return Response.json(
        { error: error.code === "not_authenticated" ? "Sesi berakhir. Silakan masuk kembali." : "Peran Anda tidak memiliki hak mengelola materi." },
        { status: error.code === "not_authenticated" ? 401 : 403 },
      );
    }
    return Response.json({ error: publicErrorMessage(error) }, { status: error instanceof CourseMutationError ? error.status : 500 });
  }
}

export const POST = (request: Request) => handle(request, "attach");
export const DELETE = (request: Request) => handle(request, "remove");
