import Link from "next/link";
import { ArrowUpRight, CalendarDays, CalendarX, Clock, MapPin } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { WaveEdge } from "@/components/sections/WaveEdge";
import { FlyerImage } from "@/components/sections/FlyerImage";

/** A card that opens its own page when the event has an href (Kegiatan detail, or the service on /kegiatan). */
export const EventCard = ({ event, featured = false }) => {
    const card = <EventCardBody event={event} featured={featured} />;
    return event.href ? (
        <Link
            href={event.href}
            data-testid={`event-link-${event.id}`}
            aria-label={`Lihat detail: ${event.title}`}
            className="group block h-full rounded-2xl transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sabbath-400 focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
            {card}
        </Link>
    ) : (
        card
    );
};

/** "Rab, 16 Des – Jum, 18 Des 2026" -> { day: "16", month: "Des" }: the first day of the event, for the large date. */
export const posterDate = (text) => {
    const match = /(\d{1,2})\s+([A-Za-z]{3})/.exec(text || "");
    return match ? { day: match[1], month: match[2] } : null;
};

const Meta = ({ timeText, locationText, className }) =>
    timeText || locationText ? (
        <div className={`flex flex-wrap gap-x-5 gap-y-1.5 text-xs ${className}`}>
            {timeText && (
                <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-sabbath-400" aria-hidden="true" />
                    {timeText}
                </span>
            )}
            {locationText && (
                <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-sabbath-400" aria-hidden="true" />
                    {locationText}
                </span>
            )}
        </div>
    ) : null;

/**
 * Every card is a 4:5 poster, so a flyer never stretches the cards beside it.
 * With a flyer: the flyer is the card and the text sits on a dark fade at its foot.
 * Without: a navy type poster led by the date.
 */
const EventCardBody = ({ event, featured }) => {
    const image = event.image_url || event.image;
    const dateText = event.start_date || event.date;
    const timeText = event.start_time || event.time;
    const locationText = event.location || event.venue;
    const descText = event.summary || event.description || event.body;
    const big = posterDate(dateText);
    const titleSize = featured ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl";
    const arrow = event.href && (
        <span className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-navy shadow-sm transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none">
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </span>
    );
    const chip = event.category && (
        <span className="relative z-10 self-start rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-navy shadow-sm">{event.category}</span>
    );

    if (image) {
        return (
            <article
                data-testid={`event-poster-${event.id}`}
                className="relative isolate flex aspect-[4/5] flex-col overflow-hidden rounded-2xl bg-navy-900 p-5 text-white ring-1 ring-white/10 sm:p-6"
            >
                <div className="absolute inset-0 -z-10 transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                    <FlyerImage src={image} alt={`Flyer ${event.title}`} aspect="h-full" imgClassName="object-top" />
                </div>
                {chip}
                {arrow}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-900 via-navy-900/90 to-transparent px-5 pb-5 pt-28 sm:px-6 sm:pb-6">
                    {dateText && (
                        <p className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.14em] text-sabbath-300">
                            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {dateText}
                        </p>
                    )}
                    <h3 className={`mt-2 font-semibold leading-tight tracking-tight line-clamp-2 ${titleSize}`}>{event.title}</h3>
                    {descText && <p className="mt-2 text-sm leading-relaxed text-white/80 line-clamp-2">{descText}</p>}
                    <Meta timeText={timeText} locationText={locationText} className="mt-4 text-white/80" />
                </div>
            </article>
        );
    }

    return (
        <article
            data-testid={`event-poster-${event.id}`}
            className="relative isolate flex aspect-[4/5] flex-col rounded-2xl bg-navy-700 p-5 text-white ring-1 ring-white/10 sm:p-6"
        >
            <div aria-hidden="true" className="absolute inset-0 -z-10 rounded-2xl bg-[radial-gradient(circle_at_85%_10%,rgba(229,169,60,0.22),transparent_55%)]" />
            {chip}
            {arrow}
            {big && (
                <p className="mt-auto pt-8 font-serif leading-none text-sabbath-400" aria-hidden="true">
                    <span className="block text-[5.5rem] italic sm:text-[6.5rem]">{big.day}</span>
                    <span className="mt-1 block font-mono text-sm uppercase not-italic tracking-[0.3em] text-sabbath-300">{big.month}</span>
                </p>
            )}
            <div className={big ? "mt-6" : "mt-auto"}>
                {dateText && (
                    <p className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.14em] text-white/70">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {dateText}
                    </p>
                )}
                <h3 className={`mt-2 font-semibold leading-tight tracking-tight line-clamp-3 transition-colors group-hover:text-sabbath-300 ${titleSize}`}>
                    {event.title}
                </h3>
                {descText && <p className="mt-2 text-sm leading-relaxed text-white/75 line-clamp-2">{descText}</p>}
                <Meta timeText={timeText} locationText={locationText} className="mt-4 border-t border-white/10 pt-4 text-white/75" />
            </div>
        </article>
    );
};

export const EventsSection = ({ events = null }) => {
    const displayEvents = events ?? [];

    return (
        <section
            data-testid="events-section"
            aria-labelledby="events-heading"
            className="relative isolate overflow-hidden bg-navy-900 py-28 text-white sm:py-36 lg:py-44"
        >
            <WaveEdge position="top" />
            <div className="mx-auto w-full max-w-[96rem] px-5 sm:px-8 lg:px-12">
                <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-10">
                    <Reveal className="max-w-3xl">
                        <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.28em] text-sabbath-300">
                            Kegiatan Jemaat
                        </p>
                        <h2
                            id="events-heading"
                            className="mt-5 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl"
                        >
                            Kegiatan yang akan <span className="font-serif italic text-sabbath-400">datang</span>
                        </h2>
                        <p className="mt-5 text-base leading-relaxed text-white/75 sm:text-lg">
                            Dari ibadah Sabat hingga bakti sosial desa — ada ruang untuk Anda ambil bagian.
                        </p>
                    </Reveal>
                    <Reveal delay={0.1}>
                        <Link
                            href="/kegiatan"
                            data-testid="events-view-all"
                            className="btn-secondary group border-white/25 text-white hover:bg-white/10"
                        >
                            Semua Kegiatan
                            <ArrowUpRight
                                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                aria-hidden="true"
                            />
                        </Link>
                    </Reveal>
                </div>

                {displayEvents.length > 0 ? (
                    <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {displayEvents.slice(0, 3).map((event, i) => (
                            <Reveal key={event.id} delay={0.1 * i}>
                                <EventCard event={event} />
                            </Reveal>
                        ))}
                    </div>
                ) : (
                    <Reveal className="mt-10">
                        <div
                            data-testid="events-empty-state"
                            className="grid gap-6 rounded-2xl border border-navy/[0.08] bg-white p-7 sm:p-10 lg:grid-cols-[auto_1fr_auto] lg:items-center lg:gap-10 lg:p-12"
                        >
                            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-900 text-sabbath-400">
                                <CalendarX className="h-7 w-7" aria-hidden="true" />
                            </span>
                            <div>
                                <h3 className="text-2xl font-semibold tracking-tight text-navy">
                                    Belum ada kegiatan mendatang
                                </h3>
                                <p className="mt-2 max-w-xl text-base leading-relaxed text-slate-600">
                                    Saat ini belum ada agenda kegiatan baru yang dijadwalkan. Silakan kunjungi kembali
                                    nanti atau hadiri jadwal ibadah rutin.
                                </p>
                            </div>
                            <Link
                                href="/sekolah-sabat"
                                prefetch={false}
                                data-testid="events-empty-state-action"
                                className="btn-primary group justify-self-start"
                            >
                                Lihat Jadwal Ibadah
                                <ArrowUpRight
                                    className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                    </Reveal>
                )}
            </div>
            <WaveEdge position="bottom" />
        </section>
    );
};

