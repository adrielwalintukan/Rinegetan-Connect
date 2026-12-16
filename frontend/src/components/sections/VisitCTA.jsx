import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { ChurchModel } from "@/components/sections/ChurchModel";
import { CHURCH, IMAGES, ROUTE_URL } from "@/data/content";
import { sectionImage } from "@/lib/section-media.mjs";

const FAQ = [
    { q: "Perlu mendaftar?", a: "Tidak. Anda bisa langsung datang dan mengikuti ibadah bersama kami." },
    { q: "Kapan sebaiknya saya datang?", a: "Silakan periksa jadwal yang berlaku sebelum berangkat.", href: "/kegiatan", link: "Cek jadwal terbaru" },
    { q: "Ingin disambut saat tiba?", a: "Anda boleh menghubungi jemaat lebih dulu. Formulir kunjungan bersifat opsional.", href: "/kontak#berkunjung", link: "Buka formulir" },
];

/** C14 "#datang": address, directions, short FAQ and the 3D facade; the fallback photo comes from Banner & Halaman (home_visit). */
export const VisitCTA = ({ sectionMedia = null }) => {
    const image = sectionImage(sectionMedia?.home_visit, IMAGES.hero, "object-cover object-[78%_center]");
    return (
        <section id="datang" data-testid="visit-cta" aria-labelledby="visit-cta-heading" className="on-paper scroll-mt-20 bg-[#fcfaf6] text-navy">
            <div className="wrap grid gap-5 py-[60px] lg:grid-cols-2 lg:gap-[7vw] lg:py-[86px]">
                <Reveal>
                    <p className="eyebrow-c14">Kunjungan pertama</p>
                    <h2 id="visit-cta-heading" className="title-c14 mb-[22px] mt-[15px] text-[clamp(2.25rem,8.9vw,4rem)]">
                        Sampai jumpa <em>di Rinegetan.</em>
                    </h2>
                    <p className="leading-[1.75] text-[#405569]">{CHURCH.address}.</p>
                    <a href={ROUTE_URL} target="_blank" rel="noopener noreferrer" data-testid="visit-cta-route" className="btn-sabbath group mb-[26px] mt-[21px]">
                        Buka rute
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
                    </a>
                    {FAQ.map((item) => (
                        <details key={item.q} className="group border-t border-[var(--rule)] last:border-b">
                            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-4 font-[660] [&::-webkit-details-marker]:hidden">
                                {item.q}
                                <span aria-hidden="true" className="text-xl font-normal group-open:hidden">+</span>
                                <span aria-hidden="true" className="hidden text-xl font-normal group-open:inline">−</span>
                            </summary>
                            <p className="mb-3 text-[0.9375rem] text-[#405569]">{item.a}</p>
                            {item.href && (
                                <Link href={item.href} prefetch={false} data-testid={item.href === "/kontak#berkunjung" ? "visit-cta-button" : undefined} className="link-arrow mb-2.5">
                                    {item.link}
                                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                </Link>
                            )}
                        </details>
                    ))}
                </Reveal>
                <ChurchModel photo={image} />
            </div>
        </section>
    );
};
