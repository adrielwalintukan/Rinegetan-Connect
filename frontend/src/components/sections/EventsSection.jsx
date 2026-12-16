import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, CalendarX, Clock, MapPin } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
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

/** A C14 agenda row: 4:5 flyer (or the date when there is none), date, title, place, arrow. */
const AgendaRow = ({ event }) => {
    const image = event.image_url || event.image;
    const dateText = event.start_date || event.date;
    const place = event.location || event.venue || event.start_time || event.time;
    const big = posterDate(dateText);
    const body = (
        <>
            <span className="w-[27%] max-w-[170px] shrink-0 overflow-hidden rounded-md">
                {image ? (
                    <FlyerImage src={image} alt={`Flyer ${event.title}`} aspect="aspect-[4/5]" />
                ) : (
                    <span aria-hidden="true" className="flex aspect-[4/5] flex-col items-center justify-center bg-navy-700 font-serif italic leading-none text-[#f5c464]">
                        <span className="text-[clamp(2rem,9vw,3.5rem)]">{big?.day ?? "·"}</span>
                        {big && <span className="mt-1 font-mono text-[0.625rem] not-italic uppercase tracking-[0.2em] text-white/75">{big.month}</span>}
                    </span>
                )}
            </span>
            <span className="min-w-0 flex-1">
                {dateText && <small className="block font-mono text-[0.625rem] uppercase tracking-[0.07em] text-[#f5c464]">{dateText}</small>}
                <strong className="my-1.5 block text-[clamp(1rem,4.6vw,1.1875rem)] font-bold leading-[1.27] tracking-[-0.035em] [overflow-wrap:anywhere]">{event.title}</strong>
                {place && <span className="block text-[0.8125rem] text-white/80">{place}</span>}
            </span>
            {event.href && <ArrowRight className="ml-auto h-5 w-5 shrink-0 text-[#f5c464] transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />}
        </>
    );
    const row = "group flex w-full items-center gap-[clamp(9px,3vw,16px)] border-t border-[var(--rule)] py-[21px] text-left";
    return event.href ? (
        <Link href={event.href} data-testid={`event-link-${event.id}`} className={`${row} hover:[&_strong]:underline hover:[&_strong]:underline-offset-4`}>
            {body}
        </Link>
    ) : (
        <div className={row}>{body}</div>
    );
};

/** Home agenda (C14 "#agenda"): upcoming events and worship services from homeAgenda, as rows in two columns. */
export const EventsSection = ({ events = null }) => {
    const displayEvents = (events ?? []).slice(0, 4);

    return (
        <section
            id="agenda"
            data-testid="events-section"
            aria-labelledby="events-heading"
            className="on-navy relative isolate overflow-x-clip bg-[#081f37] text-white"
        >
            <div className="wrap py-[60px] lg:py-[86px]">
                <Reveal>
                    <p className="eyebrow-c14">Agenda jemaat</p>
                    <h2 id="events-heading" className="title-c14 mb-[22px] mt-[15px] text-[clamp(2.25rem,8.9vw,4rem)]">
                        Kegiatan <em>mendatang.</em>
                    </h2>
                </Reveal>

                {displayEvents.length > 0 ? (
                    <>
                        <ul className="grid lg:hidden">
                            {displayEvents.map((event, i) => (
                                <li key={event.id} className="min-w-0">
                                    <Reveal delay={0.065 * Math.min(i, 3)}>
                                        <AgendaRow event={event} />
                                    </Reveal>
                                </li>
                            ))}
                        </ul>
                        {/* Desktop keeps the earlier poster cards (owner, 16-12): three columns, four from xl. */}
                        <ul className="mb-10 hidden gap-6 lg:grid lg:grid-cols-3 xl:grid-cols-4">
                            {displayEvents.map((event, i) => (
                                <li key={event.id} className={i === 3 ? "min-w-0 lg:hidden xl:block" : "min-w-0"}>
                                    <Reveal delay={0.065 * Math.min(i, 3)}>
                                        <EventCard event={event} />
                                    </Reveal>
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <Reveal>
                        <div data-testid="events-empty-state" className="flex flex-col gap-3 border-t border-[var(--rule)] py-6">
                            <CalendarX className="h-6 w-6 text-[#f5c464]" aria-hidden="true" />
                            <h3 className="text-xl font-bold tracking-tight">Belum ada kegiatan mendatang</h3>
                            <p className="max-w-xl text-[0.9375rem] leading-relaxed text-white/80">
                                Saat ini belum ada agenda baru yang dijadwalkan. Silakan kunjungi kembali nanti atau hadiri jadwal ibadah rutin.
                            </p>
                            <a href="#jadwal" data-testid="events-empty-state-action" className="link-arrow">
                                Lihat jadwal ibadah
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </a>
                        </div>
                    </Reveal>
                )}
                <Link href="/kegiatan" data-testid="events-view-all" className="link-arrow mt-4">
                    Semua kegiatan
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
            </div>
        </section>
    );
};
