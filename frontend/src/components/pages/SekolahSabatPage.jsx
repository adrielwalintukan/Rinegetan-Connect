/* eslint-disable @next/next/no-img-element -- Phase 1 keeps external static fallback images. */
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, Clock } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { EmptyState } from "@/components/ui/EmptyState";
import { SABBATH, IMAGES } from "@/data/content";
import { sabbathTime, weeklyRows } from "@/lib/weekly-schedule";
import { currentSabbathWeek } from "@/lib/sabbath/week.mjs";


const OBJECT_FIT = {
    contain: "object-contain",
    bottom: "object-cover object-bottom",
    top: "object-cover object-top",
};

const monthName = (iso) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso));

/**
 * C14 "#sekolah-sabat": this week's lesson with a Sabtu-Jumat day rail, the quarter materials (Adventech), weekly times.
 * Every lesson and daily reading opens inside the site (SabbathReader).
 * @param {{ initialSchedules?: any[] | null, sectionMedia?: any, catalog?: any }} props
 */
export default function SekolahSabatPage({ initialSchedules = null, sectionMedia = null, catalog = null }) {
    const materials = catalog?.status === "available" && Array.isArray(catalog.classes) ? catalog.classes : [];
    const archives = catalog?.archives ?? [];
    const reason = catalog?.reason ?? catalog?.status;
    const notice = reason === "invalid" ? "Data dari Adventech tidak valid."
        : reason === "unavailable" ? "Adventech belum dapat dihubungi."
        : "Materi triwulan terbaru belum tersedia.";
    const weekly = initialSchedules !== null ? weeklyRows(initialSchedules) : SABBATH.weekly;
    const media = sectionMedia?.sekolah_sabat;
    const adult = materials.find((entry) => entry.classId === "adult");
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Makassar" }).format(new Date());
    const week = adult && !catalog.archived ? currentSabbathWeek(adult.period, adult.quarterly.lessons, today) : null;
    const lessonBase = week ? `/sekolah-sabat/${adult.quarterly.id}/${week.lesson.id}` : null;
    const sabbath = sabbathTime(initialSchedules ?? []);
    return (
        <section data-testid="sekolah-sabat-page" className="pb-20 sm:pb-28">
            <PageHero
                eyebrow="Sekolah Sabat"
                title={<>Kelas Alkitab untuk <Accent>setiap usia.</Accent></>}
                description={`Setiap Sabtu pukul ${sabbath.time} di GMAHK Rinegetan. Pelajaran dan bacaan harian dibuka langsung di situs ini.`}
            >
                {week ? (
                    <a href={`${lessonBase}/${week.days[week.today].id}`} className="btn-sabbath group">
                        Bacaan {monthName(today)}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
                    </a>
                ) : (
                    <a href="#materi" className="btn-sabbath group">
                        Lihat materi
                        <ArrowRight className="h-4 w-4 rotate-90" aria-hidden="true" />
                    </a>
                )}
            </PageHero>

            <div className="wrap">
                {week && (
                    <section aria-labelledby="ss-week-title" className="border-b border-navy/15 py-10">
                    <Reveal>
                        <p className="eyebrow-c14">{adult.label} · Minggu ini</p>
                        <h2 id="ss-week-title" className="title-c14 mt-3 text-[clamp(2rem,7vw,3rem)] text-navy">{week.lesson.title}</h2>
                        <p className="mt-3 text-[#405569]">Pelajaran {week.number} dari {adult.quarterly.lessons.length} · {adult.quarterly.title}</p>
                        <nav aria-label="Bacaan harian minggu ini" className="mt-6">
                            <ol className="grid max-w-xl grid-cols-7 gap-1">
                                {week.days.map((day, i) => (
                                    <li key={day.id}>
                                        <a
                                            href={`${lessonBase}/${day.id}`}
                                            aria-current={i === week.today ? "date" : undefined}
                                            aria-label={`${day.name} ${day.date}`}
                                            className="flex min-h-[4.5rem] flex-col items-center justify-center rounded-[10px] text-navy hover:bg-[#efece4] aria-[current=date]:bg-navy aria-[current=date]:text-white"
                                        >
                                            <span className="text-xs text-current opacity-75">{day.name}</span>
                                            <span className="mt-1 text-lg font-bold">{day.date}</span>
                                        </a>
                                    </li>
                                ))}
                            </ol>
                        </nav>
                        <a href={lessonBase} className="link-arrow mt-4">
                            Lihat bacaan minggu ini
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </a>
                    </Reveal>
                    </section>
                )}

                <section id="materi" aria-labelledby="ss-materials-title" className="scroll-mt-28 py-10">
                    <p className="eyebrow-c14">Belajar dalam Bahasa Indonesia</p>
                    <h2 id="ss-materials-title" className="title-c14 mt-3 text-[clamp(1.75rem,6vw,2.5rem)] text-navy">
                        Materi Sekolah Sabat
                    </h2>
                    {catalog?.archived && (
                        <p className="mt-5 max-w-3xl border-l-4 border-amber-500 bg-[#f8f6ef] px-4 py-3 leading-relaxed text-navy">
                            {notice} Anda masih dapat mengakses pelajaran triwulan sebelumnya.
                        </p>
                    )}
                    {materials.length > 0 ? (
                        <ul className="mt-6 border-t-2 border-navy">
                            {materials.map(({ classId, label, quarterly, period, sourceUrl, fetchedAt }) => (
                                <li key={classId} className="min-w-0 break-words border-b border-navy/15 py-6">
                                    <h3 className="eyebrow-c14">{label}{catalog.archived && " · Arsip"}</h3>
                                    <p className="mt-2 text-[1.3125rem] font-bold leading-snug tracking-[-0.03em] text-navy">{quarterly.title}</p>
                                    {period && <p className="mt-1 text-sm text-[#405569]">{period} · {quarterly.lessons.length} pelajaran</p>}
                                    {quarterly.credits.map((credit, index) => (
                                        <p key={index} className="mt-1 text-sm leading-relaxed text-[#405569]">{credit.name}: {credit.value}</p>
                                    ))}
                                    {sourceUrl === `https://sabbath-school.adventech.io/in/${quarterly.id}` && (
                                        <div className="mt-5">
                                            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                                                <a href={`/sekolah-sabat/${quarterly.id}`} className="btn-primary group">
                                                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                                                    Lihat pelajaran Sekolah Sabat
                                                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
                                                </a>
                                                <a href={sourceUrl} className="link-arrow">
                                                    Buka materi di Adventech
                                                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                                </a>
                                            </div>
                                            <p className="mt-3 text-xs leading-relaxed text-[#405569]">
                                                Sumber: Adventech · Bahasa Indonesia
                                                {fetchedAt && <> · Diperbarui <time dateTime={fetchedAt}>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" }).format(new Date(fetchedAt))} WITA</time></>}
                                            </p>
                                        </div>
                                    )}
                                    {catalog.archived && (
                                        <details className="mt-5 border-t border-navy/15">
                                            <summary className="cursor-pointer py-4 font-bold text-navy">Daftar pelajaran ({quarterly.lessons.length})</summary>
                                            <ol className="grid gap-x-8 md:grid-cols-2">
                                                {quarterly.lessons.map(lesson => (
                                                    <li key={lesson.id} className="border-t border-navy/10">
                                                        <a href={`/sekolah-sabat/${quarterly.id}/${lesson.id}`} className="flex min-h-11 gap-3 py-3 text-navy hover:underline">
                                                            <span className="font-bold">{lesson.id}</span>{lesson.title}
                                                        </a>
                                                    </li>
                                                ))}
                                            </ol>
                                        </details>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="mt-6 border-y border-navy/15 py-6">
                            <h3 className="text-lg font-bold text-navy">{reason === "invalid" ? "Data materi tidak valid" : "Materi belum tersedia"}</h3>
                            <p className="mt-2 max-w-xl leading-relaxed text-[#405569]">{notice} Coba lagi nanti. Kelas di gereja tetap berlangsung setiap Sabtu.</p>
                        </div>
                    )}
                    {archives.length > 0 && (
                        <nav aria-label="Arsip triwulan" className="mt-6">
                            <h3 className="text-xl font-bold text-navy">Arsip triwulan</h3>
                            <div className="mt-3 grid items-start gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                                {Object.entries(Object.groupBy(archives, q => q.id.slice(0, 4))).reverse().map(([year, issues]) => (
                                    <details key={year} className="border-t border-navy/20">
                                        <summary className="cursor-pointer py-3 font-bold text-navy hover:underline">{year}</summary>
                                        {issues.map(q => (
                                            <a key={q.id} href={`/sekolah-sabat/${q.id}`} className="block min-h-11 border-t border-navy/10 py-3 text-navy hover:underline">
                                                <span className="mr-2 text-sm font-bold">TW {Number(q.id.slice(-2))}</span>{q.title}
                                            </a>
                                        ))}
                                    </details>
                                ))}
                            </div>
                        </nav>
                    )}
                </section>

                <Reveal className="grid gap-8 border-t border-navy/15 pt-10 lg:grid-cols-2 lg:items-center lg:gap-[7vw]">
                    <div data-testid="ss-weekly-schedule">
                        <h2 className="text-[1.5rem] font-bold tracking-[-0.03em] text-navy">Jadwal mingguan</h2>
                        {weekly.length > 0 ? (
                            <ul className="mt-3 space-y-1 text-[#405569]">
                                {weekly.map((row, i) => (
                                    <li key={i}>{row.day} · {row.name} {row.time.replace(":", ".")}</li>
                                ))}
                            </ul>
                        ) : (
                            <div className="mt-4">
                                <EmptyState
                                    icon={Clock}
                                    compact
                                    title="Belum Ada Jadwal Khusus"
                                    description={`Jadwal ibadah mingguan sedang diperbarui. Sekolah Sabat tetap berlangsung setiap Sabtu pukul ${sabbath.time}.`}
                                    testId="schedules-empty"
                                />
                            </div>
                        )}
                        <Link href="/kegiatan#jadwal-pelayanan" prefetch={false} className="link-arrow mt-3">
                            Jadwal dan petugas ibadah
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>
                    <figure className="m-0 aspect-[16/10] overflow-hidden rounded-[14px] bg-[#e7e4dc]">
                        <img
                            src={media?.image_url || media?.url || IMAGES.bibleStudy.src}
                            alt={media?.alt_text || IMAGES.bibleStudy.alt}
                            loading="lazy"
                            className={`h-full w-full ${OBJECT_FIT[media?.object_position] || "object-cover object-center"}`}
                        />
                    </figure>
                </Reveal>
            </div>
        </section>
    );
}
