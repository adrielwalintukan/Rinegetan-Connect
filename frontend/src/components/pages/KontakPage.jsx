"use client";

import { ArrowRight, ArrowUpRight, BookOpen, Church, Facebook, HeartHandshake, Instagram, Mail, MapPin, MessageCircle, Navigation, Phone, Youtube } from "lucide-react";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { Reveal } from "@/components/motion/Reveal";
import { CHURCH, ROUTE_URL, SABBATH } from "@/data/content";
import { PrayerRequestForm } from "@/components/forms/PrayerRequestForm";
import { VisitForm } from "@/components/forms/VisitForm";

const SOCIAL_ICONS = { facebook: Facebook, instagram: Instagram, youtube: Youtube };

const CHOICES = [
    { href: "#berkunjung", title: "Kunjungan pertama", text: "Jam ibadah, rute, dan panduan datang.", Icon: Church },
    { href: "#permohonan-doa", title: "Permohonan doa", text: "Sampaikan pokok doa secara pribadi.", Icon: HeartHandshake },
    { href: "/pelajari-alkitab#ingin-belajar", title: "Belajar Alkitab", text: "Minta pendampingan untuk belajar.", Icon: BookOpen },
];

/** C14 "#kontak": three choices, the visit and prayer forms at their stable anchors, then location and socials. */
export default function KontakPage() {
    return (
        <section data-testid="kontak-page" className="pb-20 sm:pb-28">
            <PageHero
                eyebrow="Kontak & lokasi"
                title={<>Mari <Accent>terhubung.</Accent></>}
                description="Kami siap menyambut Anda di Rinegetan, menemani Anda belajar, dan mendoakan Anda."
            />
            <div className="wrap">
                <ul className="pt-6">
                    {CHOICES.map(({ href, title, text, Icon }) => (
                        <li key={href}>
                            <a href={href} className="group flex min-h-11 items-center gap-4 border-b border-navy/15 py-5">
                                <Icon className="h-6 w-6 shrink-0 self-start text-[#87530b]" strokeWidth={1.6} aria-hidden="true" />
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[1.1875rem] font-bold tracking-[-0.03em] text-navy group-hover:underline group-hover:underline-offset-4">{title}</span>
                                    <span className="mt-1 block text-sm text-[#405569]">{text}</span>
                                </span>
                                <ArrowRight className="h-5 w-5 shrink-0 text-navy transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
                            </a>
                        </li>
                    ))}
                </ul>

                <div className="grid gap-12 pt-12 lg:grid-cols-2 lg:gap-[7vw]">
                    <Reveal>
                        <div id="berkunjung" data-testid="visit-info-card" className="scroll-mt-28">
                            <p className="eyebrow-c14">Kunjungan pertama</p>
                            <h2 className="title-c14 mt-3 text-[clamp(1.875rem,6.5vw,2.75rem)] text-navy">
                                Pertama kali <em>berkunjung?</em>
                            </h2>
                            <p className="mt-3 leading-[1.75] text-[#405569]">
                                Datanglah Sabtu pagi — {SABBATH.items[0].name} dimulai pukul {SABBATH.items[0].time}. Anda disambut sebagai
                                tamu; tidak ada persiapan khusus yang perlu dilakukan.
                            </p>
                            <section aria-labelledby="kunjungan-form-heading" className="mt-6 border-t-2 border-navy pt-6">
                                <h3 id="kunjungan-form-heading" className="text-lg font-bold text-navy">Saya ingin berkunjung</h3>
                                <VisitForm />
                            </section>
                        </div>
                    </Reveal>
                    <Reveal delay={0.065}>
                        <section id="permohonan-doa" aria-labelledby="permohonan-doa-heading" data-testid="prayer-request" className="scroll-mt-28">
                            <p className="eyebrow-c14">Kami mendoakan Anda</p>
                            <h2 id="permohonan-doa-heading" className="title-c14 mt-3 text-[clamp(1.875rem,6.5vw,2.75rem)] text-navy">
                                Permohonan <em>doa.</em>
                            </h2>
                            <div className="mt-6 border-t-2 border-navy">
                                <PrayerRequestForm />
                            </div>
                        </section>
                    </Reveal>
                </div>

                <Reveal className="mt-14 grid gap-8 border-t border-navy/15 pt-12 lg:grid-cols-2 lg:gap-[7vw]">
                    <address id="kontak-gereja" className="scroll-mt-28 not-italic">
                        <p className="eyebrow-c14">Lokasi gereja</p>
                        <h2 className="title-c14 mt-3 text-[clamp(1.875rem,6.5vw,2.75rem)] text-navy">Jemaat <em>Rinegetan.</em></h2>
                        <p className="mt-3 flex gap-3 leading-[1.75] text-[#405569]">
                            <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#87530b]" aria-hidden="true" />
                            <span data-testid="contact-address">{CHURCH.address}</span>
                        </p>
                        {CHURCH.phone && (
                            <p className="mt-2 flex gap-3 text-navy">
                                <Phone className="mt-1 h-4 w-4 shrink-0 text-[#87530b]" aria-hidden="true" />
                                <a href={`tel:${CHURCH.phone.replace(/[^+\d]/g, "")}`} data-testid="contact-phone" className="hover:underline">{CHURCH.phone}</a>
                            </p>
                        )}
                        {CHURCH.whatsapp && (
                            <p className="mt-2 flex gap-3 text-navy">
                                <MessageCircle className="mt-1 h-4 w-4 shrink-0 text-[#87530b]" aria-hidden="true" />
                                <a href={CHURCH.whatsapp} target="_blank" rel="noopener noreferrer" data-testid="contact-whatsapp" className="hover:underline">WhatsApp jemaat</a>
                            </p>
                        )}
                        {CHURCH.email && (
                            <p className="mt-2 flex gap-3 text-navy">
                                <Mail className="mt-1 h-4 w-4 shrink-0 text-[#87530b]" aria-hidden="true" />
                                <a href={`mailto:${CHURCH.email}`} data-testid="contact-email" className="hover:underline">{CHURCH.email}</a>
                            </p>
                        )}
                        <a href={ROUTE_URL} target="_blank" rel="noopener noreferrer" className="btn-sabbath group mt-6">
                            <Navigation className="h-4 w-4" aria-hidden="true" /> Buka rute
                        </a>
                        {CHURCH.socials.length > 0 && (
                            <div data-testid="contact-socials" className="mt-8">
                                <p className="eyebrow-c14">Media sosial jemaat</p>
                                <ul className="mt-2">
                                    {CHURCH.socials.map((social) => {
                                        const Icon = SOCIAL_ICONS[social.icon];
                                        return (
                                            <li key={social.label}>
                                                <a href={social.href} target="_blank" rel="noopener noreferrer" data-testid={`contact-social-${social.icon}`} className="row-c14 text-navy">
                                                    <span className="flex items-center gap-3"><Icon className="h-5 w-5 text-[#87530b]" aria-hidden="true" />{social.label}</span>
                                                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                                </a>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </address>
                    <div className="overflow-hidden rounded-[14px] bg-[#e7e4dc]">
                        <iframe
                            title="Peta lokasi GMAHK Rinegetan"
                            data-testid="contact-map"
                            src={`https://www.google.com/maps?q=${encodeURIComponent(CHURCH.mapsQuery)}&output=embed`}
                            className="h-72 w-full lg:h-full lg:min-h-[26rem]"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                        />
                    </div>
                </Reveal>
            </div>
        </section>
    );
}
