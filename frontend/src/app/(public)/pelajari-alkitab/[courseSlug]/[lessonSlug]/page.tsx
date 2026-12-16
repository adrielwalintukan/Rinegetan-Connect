import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/sections/PageHero";
import { ReaderTypeTools } from "@/components/ui/ReaderTypeTools";
import { LessonLearningActions } from "@/components/learning/LessonLearningActions";
import BackLink from "@/components/ui/BackLink";
import { FileText } from "lucide-react";
import { formatPdfSize, lessonPdfUrl } from "@/lib/courses/lesson-pdf";
import { getPublicCourse, getPublicCourseLessons, getPublicLesson } from "@/lib/courses/public-queries";

type Props = { params: Promise<{ courseSlug: string; lessonSlug: string }> };
async function publicLesson(params: Props["params"]) {
  await connection();
  const { courseSlug, lessonSlug } = await params;
  const course = await getPublicCourse(courseSlug);
  if (!course) notFound();
  const lesson = await getPublicLesson(course.id, lessonSlug);
  if (!lesson || lesson.course_id !== course.id) notFound();
  return { course, lesson };
}

export async function generateMetadata({ params }: Props) {
  const { course, lesson } = await publicLesson(params);
  return {
    title: lesson.title,
    description: lesson.summary,
    alternates: { canonical: `/pelajari-alkitab/${course.slug}/${lesson.slug}` },
    openGraph: {
      url: `/pelajari-alkitab/${course.slug}/${lesson.slug}`,
      images: ["/opengraph-image"],
      title: `${lesson.title} | GMAHK Rinegetan`,
      description: lesson.summary,
    },
  };
}

export default async function BibleLesson({ params }: Props) {
  const { course, lesson } = await publicLesson(params);
  const lessons = await getPublicCourseLessons(course.id);
  const index = lessons.findIndex(row => row.id === lesson.id);
  const previous = index > 0 ? lessons[index - 1] : null;
  const next = index >= 0 ? lessons[index + 1] : null;
  const courseUrl = `/pelajari-alkitab/${course.slug}`;
  return <section className="pb-20 sm:pb-28">
    <PageHero back={[{ href: "/pelajari-alkitab", label: "Pelajari Alkitab" }, { href: courseUrl, label: course.title }]} eyebrow={`Pelajaran ${lesson.position}`} title={lesson.title} description={lesson.summary || undefined} />
    <div className="wrap">
      <article className="mx-auto min-w-0 max-w-3xl break-words pt-6 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/15 pb-4">
          <ReaderTypeTools target="lesson-body" />
          {lesson.attachment_size ? <a href={lessonPdfUrl(lesson.id)} target="_blank" rel="noopener" className="link-arrow">
            <FileText aria-hidden="true" className="h-5 w-5" />Buka PDF materi ({formatPdfSize(lesson.attachment_size)})
          </a> : null}
        </div>
        <div id="lesson-body" data-testid="lesson-body" className="mt-8 space-y-6 text-[length:var(--reader-size,1.0625rem)] leading-[1.8] text-navy">
          {lesson.body.replace(/\r\n?/g, "\n").split(/\n[\t ]*\n/).filter(paragraph => paragraph.trim()).map((paragraph, i) => <p key={i} className="whitespace-pre-line">{paragraph}</p>)}
        </div>
        <LessonLearningActions courseId={course.id} lessonId={lesson.id} />
        <nav aria-label="Navigasi pelajaran" className="mt-8 grid gap-3 border-t-2 border-navy pt-6 sm:grid-cols-2">
          {previous && <Link prefetch={false} href={`${courseUrl}/${previous.slug}`} className="row-c14 border-b-0 sm:col-start-1">Sebelumnya: {previous.title}</Link>}
          {next && <Link prefetch={false} href={`${courseUrl}/${next.slug}`} className="row-c14 border-b-0 sm:col-start-2 sm:justify-end sm:text-right">Berikutnya: {next.title}</Link>}
        </nav>
        <div className="mt-4 flex flex-wrap gap-x-6">
          <BackLink href={courseUrl}>Kembali ke course</BackLink>
          <Link prefetch={false} href="/pelajari-alkitab#ingin-belajar" className="link-arrow">Ingin belajar bersama?</Link>
        </div>
      </article>
    </div>
  </section>;
}
