/* eslint-disable @next/next/no-img-element -- card photos come from Banner & Halaman or the built-in fallbacks. */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { MINISTRY_CARDS } from "@/data/content";
import { sectionImage } from "@/lib/section-media.mjs";

/**
 * C14 "#layanan": three photo cards; photos come from Banner & Halaman (home_card_*) and fall back to the built-in ones.
 * `bare` drops the heading and band (the /pelayanan page has its own header).
 */
export const DigitalMinistrySection = ({ sectionMedia = null, bare = false }) => (
    <section
        id="layanan"
        data-testid="digital-ministry-section"
        aria-labelledby="digital-ministry-heading"
        className={`on-paper relative isolate overflow-x-clip text-navy ${bare ? "bg-[#fcfaf6]" : "bg-[#efece4]"}`}
    >
        <div className={`wrap ${bare ? "pb-4 pt-8" : "py-[60px] lg:py-[86px]"}`}>
            <Reveal className={bare ? "sr-only" : undefined}>
                <p className="eyebrow-c14">Pelayanan digital</p>
                <h2 id="digital-ministry-heading" className="title-c14 mb-[22px] mt-[15px] text-[clamp(2.25rem,8.9vw,4rem)]">
                    Kami ada untuk <em>Anda.</em>
                </h2>
            </Reveal>
            <ul className={`grid gap-4 md:grid-cols-3 ${bare ? "" : "mt-8"}`}>
                {MINISTRY_CARDS.map((card, i) => {
                    const image = sectionImage(sectionMedia?.[card.slot], card.image);
                    return (
                        <li key={card.id} className="min-w-0">
                            <Reveal delay={0.065 * i} className="h-full">
                                <Link
                                    prefetch={false}
                                    href={card.href}
                                    data-testid={`ministry-card-${card.id}`}
                                    className="group relative isolate flex h-full min-h-[clamp(212px,62vw,320px)] items-end overflow-hidden rounded-[14px] bg-navy p-6 text-white md:min-h-[clamp(300px,32vw,480px)]"
                                >
                                    <img
                                        src={image.src}
                                        alt={image.alt}
                                        loading="lazy"
                                        className={`absolute inset-0 -z-20 h-full w-full ${image.fit} transition-transform duration-700 motion-safe:group-hover:scale-[1.055]`}
                                    />
                                    <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#071e3500_15%,#071e35ef)]" />
                                    <div>
                                        <h3 className="mb-1.5 text-[clamp(1.4375rem,2.25vw,2.25rem)] font-bold tracking-[-0.04em]">{card.title}</h3>
                                        <span className="flex items-center gap-2 text-[0.9375rem] font-[650] text-[#ffcc70]">
                                            {card.cta}
                                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
                                        </span>
                                    </div>
                                </Link>
                            </Reveal>
                        </li>
                    );
                })}
            </ul>
        </div>
    </section>
);
