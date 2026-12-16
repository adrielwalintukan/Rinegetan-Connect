/* eslint-disable @next/next/no-img-element -- the photo comes from Banner & Halaman (tentang_kami) or the built-in fallback. */
import Link from "next/link";
import { ArrowRight, BookOpen, Globe, HeartHandshake, Sunrise } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { EntityLockup } from "@/components/identity/EntityLockup";
import { CHURCH, IMAGES } from "@/data/content";

const VALUES = [
    {
        icon: BookOpen,
        title: "Alkitab sebagai dasar",
        text: "Firman Tuhan adalah satu-satunya ukuran iman dan pengajaran kami.",
    },
    {
        icon: Sunrise,
        title: "Sabat hari ketujuh",
        text: "Kami memelihara Sabat sebagai tanda perjanjian, perhentian, dan pengharapan.",
    },
    {
        icon: HeartHandshake,
        title: "Kasih yang melayani",
        text: "Iman diwujudkan dalam pelayanan nyata bagi keluarga dan masyarakat desa.",
    },
    {
        icon: Globe,
        title: "Pengharapan Advent",
        text: "Kami menantikan kedatangan Yesus kembali dan membagikan pengharapan itu.",
    },
];

const OBJECT_FIT = {
    contain: "object-contain",
    bottom: "object-cover object-bottom",
    top: "object-cover object-top",
};

/**
 * C14 "#tentang-kami": story header with the church photo, welcome, the four principles as ruled rows, identity.
 * @param {{ sectionMedia?: any }} props
 */
export default function TentangKamiPage({ sectionMedia = null }) {
    const media = sectionMedia?.tentang_kami;
    return (
        <>
            <section data-testid="about-hero" className="bg-[#081f37]">
                <PageHero
                    eyebrow="Tentang Kami"
                    title={<>Jemaat <Accent>Rinegetan.</Accent></>}
                    description={`Kami adalah jemaat ${CHURCH.fullName} di Tondano, Minahasa, bagian dari keluarga Advent sedunia.`}
                >
                    <Link href="/tentang-kami/pelayan-jemaat" className="on-navy link-arrow">
                        Kenali pelayan jemaat
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </PageHero>
                <figure className="m-0 lg:wrap lg:pb-16">
                    <img
                        src={media?.image_url || media?.url || IMAGES.community.src}
                        alt={media?.alt_text || IMAGES.community.alt}
                        className={`aspect-[1.6] w-full lg:aspect-[21/9] lg:rounded-[14px] ${OBJECT_FIT[media?.object_position] || "object-cover object-center"}`}
                    />
                </figure>
            </section>

            <section aria-labelledby="about-welcome-heading" className="on-paper bg-[#fcfaf6] text-navy">
                <div className="wrap grid gap-5 py-[60px] lg:grid-cols-2 lg:gap-[7vw] lg:py-[86px]">
                    <Reveal>
                        <p className="eyebrow-c14">Di Rinegetan</p>
                        <h2 id="about-welcome-heading" className="title-c14 mt-[15px] text-[clamp(2.125rem,8vw,3.25rem)]">
                            Beribadah <em>bersama.</em>
                        </h2>
                    </Reveal>
                    <Reveal delay={0.065} className="space-y-4 leading-[1.75] text-[#405569]">
                        <p>
                            Setiap Sabat, kami berkumpul untuk beribadah, belajar Alkitab, dan saling menguatkan. Anda dan keluarga
                            dipersilakan datang, termasuk jika ini kunjungan pertama Anda.
                        </p>
                        <p>
                            Singkatan GMAHK — Gereja Masehi Advent Hari Ketujuh — adalah nama resmi gereja kami di Indonesia. Sebagai bagian
                            dari keluarga Advent sedunia, kami memelihara Sabat hari ketujuh, menaruh Alkitab sebagai dasar iman, dan hidup
                            dalam pengharapan akan kedatangan Kristus yang kedua kali.
                        </p>
                        <Link href="/#jadwal" className="link-arrow">
                            Lihat jadwal ibadah
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </Reveal>
                </div>
            </section>

            <section data-testid="about-values" aria-labelledby="about-values-heading" className="on-paper bg-[#efece4] text-navy">
                <div className="wrap py-[60px] lg:py-[86px]">
                    <Reveal>
                        <p className="eyebrow-c14">Yang kami pegang</p>
                        <h2 id="about-values-heading" className="title-c14 mb-8 mt-[15px] text-[clamp(2.125rem,8vw,3.25rem)]">
                            Empat hal yang <em>menuntun</em> kami
                        </h2>
                    </Reveal>
                    <div className="grid lg:grid-cols-2 lg:gap-x-[7vw]">
                        {VALUES.map((v, i) => (
                            <Reveal key={v.title} delay={0.065 * Math.min(i, 3)}>
                                <article data-testid={`about-value-${i}`} className="flex gap-5 border-t border-[var(--rule)] py-7">
                                    <v.icon className="mt-1 h-6 w-6 shrink-0 text-[#87530b]" strokeWidth={1.6} aria-hidden="true" />
                                    <div>
                                        <h3 className="text-[1.3125rem] font-bold tracking-[-0.03em]">{v.title}</h3>
                                        <p className="mt-2 leading-[1.7] text-[#405569]">{v.text}</p>
                                    </div>
                                </article>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>

            <section aria-labelledby="about-identity-heading" className="on-paper bg-[#fcfaf6] text-navy">
                <div className="wrap grid gap-8 py-[60px] lg:grid-cols-2 lg:items-center lg:gap-[7vw] lg:py-[86px]">
                    <Reveal>
                        <div data-testid="about-identity-card" className="rounded-[14px] bg-[#f5ebd4] p-6 sm:p-8">
                            <EntityLockup />
                        </div>
                    </Reveal>
                    <Reveal delay={0.065}>
                        <h2 id="about-identity-heading" className="text-[1.5rem] font-bold tracking-[-0.03em]">Identitas jemaat</h2>
                        <p className="mt-3 leading-[1.75] text-[#405569]">
                            Lambang di atas adalah lambang resmi Gereja Masehi Advent Hari Ketujuh — Alkitab yang terbuka, Salib, dan nyala
                            api Roh. Kami menggunakannya sesuai pedoman identitas resmi gereja, tanpa diubah.
                        </p>
                        <p className="eyebrow-c14 mt-4">Bagian dari GMAHK sedunia · ±22 juta anggota</p>
                        <Link href="/tentang-kami/pelayan-jemaat" className="link-arrow mt-2">
                            Temui pelayan jemaat
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </Reveal>
                </div>
            </section>
        </>
    );
}
