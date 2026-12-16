import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/sections/PageHero";
import { CourseLearning } from "@/components/learning/CourseLearning";
import { getPublicCourse, getPublicCourseLessons } from "@/lib/courses/public-queries";

type Props = { params: Promise<{ courseSlug: string }> };

export async function generateMetadata({ params }: Props) {
  await connection();
  const { courseSlug } = await params;
  const course = await getPublicCourse(courseSlug);
  if (!course) notFound();
  return {
    title: course.title,
    description: course.summary,
    alternates: { canonical: `/pelajari-alkitab/${course.slug}` },
    openGraph: {
      url: `/pelajari-alkitab/${course.slug}`,
      images: ["/opengraph-image"],
      title: `${course.title} | GMAHK Rinegetan`,
      description: course.summary,
    },
  };
}

export default async function BibleCourse({ params }: Props) {
  await connection();
  const { courseSlug } = await params;
  const course = await getPublicCourse(courseSlug);
  if (!course) notFound();
  const lessons = await getPublicCourseLessons(course.id);
  return <section className="pb-20 sm:pb-28">
    <PageHero back={{ href: "/pelajari-alkitab", label: "Pelajari Alkitab" }} eyebrow={`Seri pelajaran · ${lessons.length} pelajaran`} title={course.title} description={course.summary || undefined} />
    <div className="wrap min-w-0 max-w-3xl break-words [overflow-wrap:anywhere]">
      <CourseLearning course={course} lessons={lessons} />
    </div>
  </section>;
}
