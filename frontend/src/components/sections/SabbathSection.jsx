import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { SABBATH } from "@/data/content";
import { weeklyRows } from "@/lib/weekly-schedule";

/** Rows of the same day share one block, in the order the schedule lists them. */
const byDay = (rows) =>
    rows.reduce((days, row) => {
        const last = days[days.length - 1];
        if (last?.day === row.day) last.rows.push(row);
        else days.push({ day: row.day, rows: [row] });
        return days;
    }, []);

/**
 * C14 "#jadwal": the weekly times from Portal Staf > Jadwal Rutin, else the fixed Sabbath times.
 * @param {{ schedules?: any[] }} props
 */
export const SabbathSection = ({ schedules = [] }) => {
    const weekly = weeklyRows(schedules);
    const days = weekly.length > 0 ? byDay(weekly) : [{ day: "Setiap Sabtu", rows: SABBATH.items }];
    return (
        <section id="jadwal" data-testid="sabbath-section" aria-labelledby="sabbath-heading" className="on-paper scroll-mt-20 bg-[#fcfaf6] text-navy">
            <div className="wrap grid gap-5 py-[60px] lg:grid-cols-2 lg:gap-[7vw] lg:py-[86px]">
                <Reveal>
                    <p className="eyebrow-c14">Jadwal ibadah</p>
                    <h2 id="sabbath-heading" className="title-c14 mb-[22px] mt-[15px] text-[clamp(2.25rem,8.9vw,4rem)]">
                        Beribadah <em>bersama.</em>
                    </h2>
                    <p className="max-w-xl leading-[1.75] text-[#405569]">
                        Setiap Sabat kami berkumpul di Rinegetan, Tondano. Anda dipersilakan datang bersama keluarga atau sendiri.
                    </p>
                    <a href="#datang" className="link-arrow mt-4">
                        Pertama kali berkunjung?
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </a>
                </Reveal>
                <Reveal delay={0.065}>
                    <div data-testid="sabbath-weekly" className="border-t-2 border-navy">
                        {days.map((group) => (
                            <div key={group.day} className="border-b border-[var(--rule)] py-[17px]">
                                <p className="eyebrow-c14">{group.day}</p>
                                {group.rows.map((row) => (
                                    <p key={row.name} className="mt-[9px] flex items-baseline justify-between gap-2.5">
                                        <strong className="min-w-0 break-words font-[650]">{row.name}</strong>
                                        <b className="shrink-0 text-sm font-[550]">{row.time.replace(":", ".")}</b>
                                    </p>
                                ))}
                            </div>
                        ))}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-7">
                        <Link href="/kegiatan#jadwal-pelayanan" prefetch={false} className="link-arrow">
                            Lihat jadwal pelayanan
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link href="/kontak#berkunjung" data-testid="sabbath-cta-berkunjung" className="link-arrow">
                            Rencanakan kunjungan
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>
                </Reveal>
            </div>
            <Reveal as="figure" className="mx-auto max-w-[770px] px-[clamp(19px,5vw,70px)] pb-[60px] text-center lg:pb-[86px]">
                <span aria-hidden="true" className="block h-11 font-serif text-[80px] italic leading-[0.8] text-[#c68729]">“</span>
                <blockquote className="text-balance font-serif text-[clamp(1.8rem,6vw,2.875rem)] font-semibold italic leading-[1.13] tracking-[-0.02em]">
                    {SABBATH.verse}.
                </blockquote>
                <figcaption className="eyebrow-c14 mt-5">{SABBATH.verseRef}</figcaption>
            </Reveal>
        </section>
    );
};
