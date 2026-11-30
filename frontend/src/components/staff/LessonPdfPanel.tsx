"use client";

import React, { useState } from "react";
import { FileText } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { clientErrorMessage } from "@/lib/api/errors";
import { MAX_PDF_BYTES, formatPdfSize, isPdfBytes, lessonPdfPath, lessonPdfUrl } from "@/lib/courses/lesson-pdf";
import type { CourseLesson } from "@/types/courses";

const field = "mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-navy disabled:bg-slate-100";
const button = "min-h-11 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-50";

interface Props { lesson: CourseLesson; disabled?: boolean; onChanged: () => void }

/** Uploads straight to the private "course-files" bucket, then asks the server to verify and attach it. */
export function LessonPdfPanel({ lesson, disabled, onChanged }: Props) {
  const [current, setCurrent] = useState({ size: lesson.attachment_size ?? null, source: lesson.attachment_source ?? "" });
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState(lesson.attachment_source ?? "");
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const locked = disabled || busy !== null;

  const call = async (method: "POST" | "DELETE", body: object) => {
    const response = await fetch("/api/staff/courses/attachment", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(typeof result?.error === "string" ? result.error : "PDF gagal diproses. Silakan coba lagi.");
    return result as { data: CourseLesson; warning?: string };
  };

  const upload = async () => {
    if (!file) return setMessage({ kind: "error", text: "Pilih berkas PDF dulu." });
    if (!source.trim()) return setMessage({ kind: "error", text: "Isi sumber / izin materi dulu." });
    if (file.size > MAX_PDF_BYTES) return setMessage({ kind: "error", text: "Ukuran PDF maksimal 20 MB." });
    if (!(await isPdfBytes(file))) return setMessage({ kind: "error", text: "Berkas ini bukan PDF. Pilih berkas berakhiran .pdf." });
    setBusy("upload"); setMessage(null);
    try {
      const path = lessonPdfPath(lesson.id, crypto.randomUUID());
      const { error } = await createBrowserSupabaseClient().storage.from("course-files").upload(path, file, { contentType: "application/pdf", upsert: false });
      if (error) throw new Error("Unggahan PDF gagal. Periksa koneksi lalu coba lagi.");
      const result = await call("POST", { lessonId: lesson.id, path, source });
      setCurrent({ size: result.data.attachment_size ?? file.size, source: result.data.attachment_source ?? source.trim() });
      setFile(null);
      setMessage({ kind: "success", text: result.warning ?? "PDF tersimpan." });
      onChanged();
    } catch (error) {
      setMessage({ kind: "error", text: clientErrorMessage(error, "PDF gagal diunggah. Silakan coba lagi.") });
    } finally { setBusy(null); }
  };

  const remove = async () => {
    setBusy("remove"); setMessage(null);
    try {
      const result = await call("DELETE", { lessonId: lesson.id });
      setCurrent({ size: null, source: "" });
      setMessage({ kind: "success", text: result.warning ?? "PDF dihapus." });
      onChanged();
    } catch (error) {
      setMessage({ kind: "error", text: clientErrorMessage(error, "PDF gagal dihapus. Silakan coba lagi.") });
    } finally { setBusy(null); }
  };

  return <section aria-labelledby="lesson-pdf-title" className="rounded-xl border border-slate-200 p-3 sm:p-4">
    <h3 id="lesson-pdf-title" className="text-sm font-semibold text-slate-700">PDF materi <span className="font-normal text-slate-500">(opsional, maksimal 20 MB)</span></h3>
    {current.size ? <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm">
      <FileText aria-hidden="true" className="h-5 w-5 shrink-0 text-navy" />
      <span className="min-w-0 flex-1 break-words text-navy">PDF terpasang ({formatPdfSize(current.size)}) · Sumber: {current.source}</span>
      <a href={lessonPdfUrl(lesson.id)} target="_blank" rel="noopener" className={`${button} inline-flex items-center border border-slate-300 text-navy`}>Buka PDF</a>
      <button type="button" onClick={remove} disabled={locked} className={`${button} border border-red-200 text-red-700`}>{busy === "remove" ? "Menghapus..." : "Hapus PDF"}</button>
    </div> : <p className="mt-1 text-xs text-slate-600">Lesson boleh berisi teks, PDF, atau keduanya. Lesson tanpa teks bisa diterbitkan bila ada PDF.</p>}
    <label className="mt-3 block text-sm font-semibold text-slate-700">{current.size ? "Ganti dengan PDF lain" : "Pilih PDF"}
      <input type="file" accept="application/pdf" disabled={locked} onChange={event => { setFile(event.target.files?.[0] ?? null); setMessage(null); }} className={`${field} file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-1.5 file:text-white`} />
    </label>
    <label className="mt-3 block text-sm font-semibold text-slate-700">Sumber / izin materi
      <input value={source} onChange={event => setSource(event.target.value)} maxLength={300} disabled={locked} placeholder="Contoh: Pelajaran Sekolah Sabat, izin penggunaan jemaat" className={field} />
    </label>
    {message && <p role={message.kind === "error" ? "alert" : undefined} aria-live="polite" className={`mt-3 break-words rounded-xl p-3 text-sm ${message.kind === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{message.text}</p>}
    <div className="mt-3 flex justify-end">
      <button type="button" onClick={upload} disabled={locked || !file} className={`${button} bg-navy text-white`}>{busy === "upload" ? "Mengunggah..." : "Unggah PDF"}</button>
    </div>
  </section>;
}
