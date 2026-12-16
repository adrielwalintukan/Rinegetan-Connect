import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { DigitalMinistrySection } from "@/components/sections/DigitalMinistrySection";
import { Reveal } from "@/components/motion/Reveal";

/** C14 "#pelayanan": the three service cards, then the invitation to learn together. @param {{ sectionMedia?: any }} props */
export default function PelayananPage({ sectionMedia = null }) {
    return (
        <>
            <section data-testid="pelayanan-intro">
                <PageHero
                    eyebrow="Pelayanan"
                    title={<>Setiap anggota, <Accent>seorang pelayan.</Accent></>}
                    description="Mari berkenalan, belajar bersama, atau sampaikan pokok doa Anda."
                />
            </section>
            <DigitalMinistrySection sectionMedia={sectionMedia} bare />
            <section className="wrap pb-20 pt-6 sm:pb-24">
                <Reveal>
                    <div
                        id="alkitab"
                        data-testid="pelayanan-alkitab-note"
                        className="grid scroll-mt-32 gap-6 border-t border-navy/15 pt-10 lg:grid-cols-2 lg:items-end lg:gap-[7vw]"
                    >
                        <div>
                            <p className="eyebrow-c14">Sabtu pagi</p>
                            <h2 className="title-c14 mt-3 text-[clamp(2rem,7vw,3rem)] text-navy">
                                Belajar <em>bersama.</em>
                            </h2>
                            <p className="mt-4 max-w-xl leading-[1.75] text-[#405569]">
                                Datang ke kelas Sekolah Sabat atau hubungi pengurus untuk belajar Alkitab secara pribadi. Semua kegiatan
                                belajar ini gratis.
                            </p>
                        </div>
                        <div className="flex flex-col items-start gap-2">
                            <Link prefetch={false} href="/sekolah-sabat" className="btn-sabbath group">
                                Lihat Sekolah Sabat
                                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
                            </Link>
                            <Link prefetch={false} href="/pelajari-alkitab#ingin-belajar" className="link-arrow">
                                Minta pendampingan
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>
                    </div>
                </Reveal>
            </section>
        </>
    );
}
