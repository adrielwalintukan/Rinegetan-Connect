// frontend/src/lib/courses/lesson-pdf.mjs
// Lesson PDF attachments in the private "course-files" bucket.
// Staff upload straight to Storage (Vercel rejects bodies above ~4.5 MB); the server verifies, attaches and removes.
// shortcut: an upload whose attach call never arrives (tab closed) stays as an orphan object; add a sweep if the bucket grows.
import { CourseMutationError } from "./mutations.mjs";

const BUCKET = "course-files";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const uuid = new RegExp(`^${UUID}$`);
export const MAX_PDF_BYTES = 20 * 1024 * 1024;

/** @param {string} lessonId @param {string} fileId */
export const lessonPdfPath = (lessonId, fileId) => `lessons/${lessonId}/${fileId}.pdf`;
/** Public reader URL; the route decides visibility. @param {string} lessonId */
export const lessonPdfUrl = (lessonId) => `/api/pelajari-alkitab/pdf/${lessonId}`;

/** @param {number} bytes */
export function formatPdfSize(bytes) {
  return bytes >= 1e6
    ? `${(bytes / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/** A real PDF starts with "%PDF-"; the bucket's MIME check only trusts the uploader's header. @param {Blob} blob */
export async function isPdfBytes(blob) {
  const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}

const bad = (message = "Data lampiran tidak valid.") => new CourseMutationError(message, 400);

/** @param {unknown} input @returns {{ lessonId: string, path: string, source: string }} */
export function parseAttachInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw bad();
  const value = /** @type {Record<string, unknown>} */ (input);
  if (Object.keys(value).some((key) => !["lessonId", "path", "source"].includes(key))) throw bad();
  const { lessonId, path, source } = value;
  if (typeof lessonId !== "string" || !uuid.test(lessonId)) throw bad();
  if (typeof path !== "string" || !new RegExp(`^lessons/${lessonId}/${UUID}\\.pdf$`).test(path)) throw bad();
  const clean = typeof source === "string" ? source.trim() : "";
  if (!clean || Array.from(clean).length > 300) throw bad("Isi sumber / izin materi (maksimal 300 karakter).");
  return { lessonId, path, source: clean };
}

/** @param {any} session @param {string} lessonId */
async function readLesson(session, lessonId) {
  const { data, error } = await session.from("course_lessons").select("id,attachment_path").eq("id", lessonId).maybeSingle();
  if (error) throw error;
  if (!data) throw new CourseMutationError("Lesson tidak ditemukan.", 404);
  return data;
}

/**
 * Verifies the uploaded object, saves it on the lesson through RLS, then removes the replaced file.
 * Any failure removes the new upload so nothing unverified stays in the bucket.
 * @param {{ session: any, admin: any }} clients
 * @param {{ lessonId: string, path: string, source: string }} input
 */
export async function attachLessonPdf({ session, admin }, { lessonId, path, source }) {
  const bucket = admin.storage.from(BUCKET);
  try {
    const lesson = await readLesson(session, lessonId);
    const { data: file, error: downloadError } = await bucket.download(path);
    if (downloadError || !file) throw bad("Berkas PDF tidak ditemukan. Silakan unggah ulang.");
    if (file.size > MAX_PDF_BYTES) throw bad("Ukuran PDF maksimal 20 MB.");
    if (!(await isPdfBytes(file))) throw bad("Berkas ini bukan PDF. Pilih berkas berakhiran .pdf.");
    const { data: saved, error } = await session.from("course_lessons")
      .update({ attachment_path: path, attachment_source: source, attachment_size: file.size })
      .eq("id", lessonId).select().single();
    if (error) throw error;
    if (lesson.attachment_path && lesson.attachment_path !== path) {
      const { error: cleanup } = await bucket.remove([lesson.attachment_path]);
      if (cleanup) console.error("old lesson PDF not removed", lessonId);
    }
    return saved;
  } catch (error) {
    await bucket.remove([path]).catch(() => {});
    if (error instanceof CourseMutationError) throw error;
    throw new CourseMutationError("PDF gagal dipasang. Pastikan Anda masih masuk sebagai staff, lalu coba lagi.", 500);
  }
}

/** @param {{ session: any, admin: any }} clients @param {string} lessonId */
export async function removeLessonPdf({ session, admin }, lessonId) {
  if (typeof lessonId !== "string" || !uuid.test(lessonId)) throw bad();
  const lesson = await readLesson(session, lessonId);
  if (!lesson.attachment_path) return lesson;
  const { data: saved, error } = await session.from("course_lessons")
    .update({ attachment_path: null, attachment_source: null, attachment_size: null })
    .eq("id", lessonId).select().single();
  if (error?.code === "23514") throw bad("Lesson Terbit tanpa isi teks harus punya PDF. Tambahkan isi teks atau jadikan Draft sebelum menghapus PDF.");
  if (error) throw new CourseMutationError("PDF gagal dihapus. Silakan coba lagi.", 500);
  const { error: cleanup } = await admin.storage.from(BUCKET).remove([lesson.attachment_path]);
  if (cleanup) console.error("lesson PDF not removed from storage", lessonId);
  return saved;
}

/**
 * Signed URL valid for 60 seconds, or null. Visibility is decided by RLS on the reader's own session:
 * anon sees only published lessons of published courses; staff see drafts too.
 * @param {{ session: any, admin: any }} clients @param {string} lessonId
 */
export async function signLessonPdf({ session, admin }, lessonId) {
  if (typeof lessonId !== "string" || !uuid.test(lessonId)) return null;
  const { data: visible } = await session.from("course_lessons").select("id,attachment_size").eq("id", lessonId).maybeSingle();
  if (!visible?.attachment_size) return null;
  const { data: row } = await admin.from("course_lessons").select("attachment_path").eq("id", lessonId).maybeSingle();
  if (!row?.attachment_path) return null;
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(row.attachment_path, 60);
  return error || !data?.signedUrl ? null : data.signedUrl;
}
