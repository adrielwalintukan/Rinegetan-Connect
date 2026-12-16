"use client";

import { useState } from "react";
import { CalendarDays, CalendarX } from "lucide-react";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { BulletinRow } from "@/components/sections/BulletinRow";
import { EventCard } from "@/components/sections/EventsSection";
import { BulletinTabs } from "@/components/sections/BulletinTabs";
import { Reveal } from "@/components/motion/Reveal";
import { EmptyState } from "@/components/ui/EmptyState";
import { EVENT_CATEGORIES } from "@/data/content";
import { cn } from "@/lib/utils";
import { WorshipScheduleSection } from "@/components/sections/WorshipScheduleSection";

/**
 * @param {{ initialEvents?: any[] | null, worshipServices?: any[] }} props
 */
export default function KegiatanPage({ initialEvents = null, worshipServices = [] }) {
    const allEvents = (initialEvents ?? []).map((event) => (event.slug ? { ...event, href: `/kegiatan/${event.slug}` } : event));
    const [filter, setFilter] = useState("Semua");
    const visible =
        filter === "Semua" ? allEvents : allEvents.filter((e) => e.category === filter);

    return (
        <section data-testid="kegiatan-page" className="pb-20 sm:pb-28">
            <PageHero
                eyebrow="Kegiatan"
                title={<>Agenda <Accent>jemaat.</Accent></>}
                description="Ibadah, persekutuan pemuda, pelajaran Sekolah Sabat, dan pelayanan masyarakat — semua terbuka untuk dihadiri."
            />
            <div className="wrap pt-6">
                <BulletinTabs current="/kegiatan" />
                {allEvents.length > 0 && (
                    <div role="group" aria-label="Saring kegiatan berdasarkan kategori" className="mt-8 flex flex-wrap gap-2">
                        {["Semua", ...EVENT_CATEGORIES].map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                data-testid={`event-filter-${cat.toLowerCase().replace(/\s+/g, "-")}`}
                                aria-pressed={filter === cat}
                                onClick={() => setFilter(cat)}
                                className={cn(
                                    "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors",
                                    filter === cat ? "border-navy bg-navy text-white" : "border-navy/20 text-navy hover:bg-[#efece4]"
                                )}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                )}

                {visible.length > 0 ? (
                    <>
                    {/* Desktop keeps the earlier poster cards (owner, 16-12); phones and tablets keep the bulletin rows. */}
                    <ul className="mt-8 hidden gap-6 lg:grid lg:grid-cols-3 xl:grid-cols-4">
                        {visible.map((event, i) => (
                            <li key={event.id} className="min-w-0">
                                <Reveal delay={0.065 * Math.min(i % 6, 3)}>
                                    <EventCard event={event} />
                                </Reveal>
                            </li>
                        ))}
                    </ul>
                    <ul className="mt-4 grid min-[830px]:grid-cols-2 min-[830px]:gap-x-11 lg:hidden">
                        {visible.map((event, i) => (
                            <li key={event.id} className="min-w-0 border-b border-navy/15">
                                <Reveal delay={0.065 * Math.min(i % 6, 3)}>
                                    <BulletinRow
                                        href={event.href}
                                        testId={`event-link-${event.id}`}
                                        image={event.image_url || event.image}
                                        imageAlt={`Flyer ${event.title}`}
                                        Icon={CalendarDays}
                                        label={event.category || "Kegiatan"}
                                        title={event.title}
                                        date={[event.start_date || event.date, event.start_time || event.time].filter(Boolean).join(" · ")}
                                        action="Lihat kegiatan"
                                    />
                                </Reveal>
                            </li>
                        ))}
                    </ul>
                    </>
                ) : allEvents.length === 0 ? (
                    <div className="mt-8">
                        <EmptyState
                            icon={CalendarX}
                            title="Belum Ada Kegiatan Mendatang"
                            description="Saat ini belum ada agenda kegiatan jemaat yang dijadwalkan. Silakan kunjungi kembali nanti atau hubungi kami untuk informasi lebih lanjut."
                            actionLabel="Hubungi Kami"
                            actionHref="/kontak"
                            testId="events-empty"
                        />
                    </div>
                ) : (
                    <div className="mt-10">
                        <EmptyState
                            icon={CalendarX}
                            compact
                            title={`Belum Ada Kegiatan pada Kategori "${filter}"`}
                            description="Silakan pilih kategori lain untuk melihat agenda kegiatan jemaat yang tersedia."
                            testId="events-empty"
                        />
                    </div>
                )}
                <WorshipScheduleSection services={worshipServices} />
            </div>
        </section>
    );
}
