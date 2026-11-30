import type { SupabaseClient } from "@supabase/supabase-js";
import type { CourseLesson } from "@/types/courses";
import * as impl from "./lesson-pdf.mjs";

type Clients = { session: SupabaseClient; admin: SupabaseClient };
export const MAX_PDF_BYTES: number = impl.MAX_PDF_BYTES;
export const lessonPdfPath: (lessonId: string, fileId: string) => string = impl.lessonPdfPath;
export const lessonPdfUrl: (lessonId: string) => string = impl.lessonPdfUrl;
export const formatPdfSize: (bytes: number) => string = impl.formatPdfSize;
export const isPdfBytes: (blob: Blob) => Promise<boolean> = impl.isPdfBytes;
export const parseAttachInput: (input: unknown) => { lessonId: string; path: string; source: string } = impl.parseAttachInput;
export const attachLessonPdf: (clients: Clients, input: { lessonId: string; path: string; source: string }) => Promise<CourseLesson> = impl.attachLessonPdf;
export const removeLessonPdf: (clients: Clients, lessonId: string) => Promise<CourseLesson> = impl.removeLessonPdf;
export const signLessonPdf: (clients: Clients, lessonId: string) => Promise<string | null> = impl.signLessonPdf;
