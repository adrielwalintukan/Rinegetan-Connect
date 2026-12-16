import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, BookOpen } from "lucide-react";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { getPublicCourses } from "@/lib/courses/public-queries";
import { IMAGES } from "@/data/content";
import { StudyInterestForm } from "@/components/learning/StudyInterestForm";

export async function generateMetadata() {
  await connection();
  return {
    title: "Pelajari Alkitab",
    description: "Baca pelajaran Alkitab yang tersedia, tanpa akun.",
    alternates: { canonical: "/pelajari-alkitab" },
    openGraph: {
      url: "/pelajari-alkitab",
      images: ["/opengraph-image"],
      title: "Pelajari Alkitab | GMAHK Rinegetan",
      description: "Baca pelajaran Alkitab yang tersedia, tanpa akun.",
    },
  };
}

export default async function BibleCatalogue() {
  await connection();
  const courses = await getPublicCourses();
  const [first, ...rest] = courses;
  return <section className="pb-20 sm:pb-28" aria-labelledby="reader-title">
    <PageHero
      eyebrow="Belajar mandiri"
      titleId="reader-title"
      title={<>Pelajari <Accent>Alkitab.</Accent></>}
      description="Baca sesuai waktu Anda, tanpa akun."
    >
      <a href="#ingin-belajar" className="link-arrow">Ingin belajar bersama? <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
    </PageHero>
    <div className="wrap min-w-0 break-words pt-8 [overflow-wrap:anywhere]">
      {!first ? <p className="border-y border-navy/15 py-8 text-[#405569]">Belum ada materi yang tersedia. Silakan kunjungi kembali.</p> : <>
        {/* C14 course cover: the newest series leads with a photo; older ones follow as rows. */}
        <article className="grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-[7vw]">
          {/* eslint-disable-next-line @next/next/no-img-element -- built-in study photo. */}
          <img src={IMAGES.bibleStudy.src} alt="" className="aspect-[2/1] w-full rounded-[14px] object-cover lg:aspect-[4/3]" />
          <div>
            <p className="eyebrow-c14">Seri terbaru</p>
            <h2 className="title-c14 mt-3 text-[clamp(2rem,7vw,3rem)] text-navy"><Link prefetch={false} href={`/pelajari-alkitab/${first.slug}`} className="inline-flex min-h-11 min-w-11 items-center hover:underline hover:underline-offset-[6px]">{first.title}</Link></h2>
            {first.summary && <p className="mt-4 whitespace-pre-line leading-[1.75] text-[#405569]">{first.summary}</p>}
            <Link prefetch={false} href={`/pelajari-alkitab/${first.slug}`} aria-hidden="true" tabIndex={-1} className="btn-sabbath group mt-6">Mulai belajar <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-[3px]" aria-hidden="true" /></Link>
          </div>
        </article>
        {rest.length > 0 && <ul className="mt-12">
          {rest.map(course => <li key={course.id}>
            <Link prefetch={false} href={`/pelajari-alkitab/${course.slug}`} className="group flex min-h-11 items-center gap-4 border-t border-navy/15 py-5">
              <BookOpen className="h-6 w-6 shrink-0 self-start text-[#87530b]" strokeWidth={1.6} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[1.1875rem] font-bold tracking-[-0.03em] text-navy group-hover:underline group-hover:underline-offset-4">{course.title}</span>
                {course.summary && <span className="mt-1 block whitespace-pre-line text-sm leading-relaxed text-[#405569]">{course.summary}</span>}
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-navy transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
            </Link>
          </li>)}
        </ul>}
      </>}
      <section id="ingin-belajar" aria-labelledby="ingin-belajar-title" className="mt-14 scroll-mt-28 border-t-2 border-navy pt-10 lg:grid lg:grid-cols-2 lg:gap-[7vw]">
        <div>
          <p className="eyebrow-c14">Gratis · tanpa tekanan</p>
          <h2 id="ingin-belajar-title" className="title-c14 mt-3 text-[clamp(2rem,7vw,3rem)] text-navy">Ingin belajar <em>bersama?</em></h2>
          <p className="mt-4 max-w-xl leading-[1.75] text-[#405569]">Pilih waktu yang cocok untuk belajar secara pribadi atau bersama kelompok kecil. Tinggalkan nama dan kontak Anda; Admin gereja akan menghubungi Anda.</p>
        </div>
        <div className="max-w-2xl"><StudyInterestForm /></div>
      </section>
    </div>
  </section>;
}
