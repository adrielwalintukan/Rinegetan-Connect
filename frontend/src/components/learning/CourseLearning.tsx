"use client";

import Link from "next/link";
import type { PublicCourse, PublicLessonSummary } from "@/types/courses";
import { getCourseLearning } from "@/lib/courses/progress";
import { useLearningProgress } from "./useLearningProgress";

export function CourseLearning({ course, lessons }: { course: PublicCourse; lessons: PublicLessonSummary[] }) {
  const { state, ready, persistent } = useLearningProgress();
  const progress = getCourseLearning(state, course.id, lessons);
  const resume = ready && lessons.find(lesson => lesson.id === progress.continueLessonId);
  const percent = progress.total ? Math.round((progress.completedCount / progress.total) * 100) : 0;
  return <section aria-label="Daftar pelajaran" className="pt-8">
    {ready && lessons.length > 0 && <div className="border-y border-navy/15 py-5">
      <p className="flex items-center justify-between gap-3 font-semibold text-navy" aria-live="polite">{progress.completedCount} dari {progress.total} pelajaran selesai<span className="text-sm font-normal text-[#405569]">{percent}%</span></p>
      <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-navy/10"><div className="h-full rounded-full bg-[#d99a2b] motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${percent}%` }} /></div>
      {resume && <Link prefetch={false} href={`/pelajari-alkitab/${course.slug}/${resume.slug}`} className="btn-sabbath mt-5 min-h-11">{progress.lastLessonId ? "Lanjut belajar" : "Mulai belajar"}</Link>}
    </div>}
    <p className="mt-4 text-sm text-[#405569]">Progres dan bookmark hanya pada browser/perangkat ini, dapat hilang jika data situs dibersihkan.</p>
    {!persistent && <p role="status" className="mt-3 text-sm text-amber-800">Penyimpanan browser tidak tersedia. Perubahan tidak tersimpan secara persisten.</p>}
    {lessons.length === 0 ? <p className="mt-6 border-y border-navy/15 py-6 text-[#405569]">Belum ada pelajaran yang tersedia untuk course ini.</p> : <ol className="mt-6 border-t-2 border-navy">
      {lessons.map(lesson => {
        const done = ready && progress.completedIds.includes(lesson.id);
        const marked = ready && progress.bookmarkedIds.includes(lesson.id);
        return <li key={lesson.id} className="border-b border-navy/15 py-5">
          <Link prefetch={false} href={`/pelajari-alkitab/${course.slug}/${lesson.slug}`} className="inline-flex min-h-11 items-center break-words text-[1.1875rem] font-bold tracking-[-0.03em] text-navy hover:underline hover:underline-offset-4">{lesson.position}. {lesson.title}</Link>
          {lesson.summary && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#405569]">{lesson.summary}</p>}
          {(done || marked) && <p className="mt-2 flex gap-2 text-xs font-semibold">{done && <span className="rounded-full bg-[#f5ebd4] px-2.5 py-1 text-[#6d4308]">Selesai</span>}{marked && <span className="rounded-full bg-navy/10 px-2.5 py-1 text-navy">Bookmark tersimpan</span>}</p>}
        </li>;
      })}
    </ol>}
  </section>;
}
