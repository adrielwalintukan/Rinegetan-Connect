import Link from "next/link";
import { Facebook, Instagram, Youtube, MapPin, Phone, Mail, Clock, ArrowUpRight, ArrowUp, MessageCircle } from "lucide-react";
import { EntityLockup } from "@/components/identity/EntityLockup";
import { AdventistSymbol } from "@/components/identity/AdventistSymbol";
import { CHURCH, NAV_LINKS, ROUTE_URL } from "@/data/content";
import { sabbathTime } from "@/lib/weekly-schedule";

const SOCIAL_ICONS = { facebook: Facebook, instagram: Instagram, youtube: Youtube };
const heading = "mb-4 font-mono text-[0.6875rem] font-bold uppercase tracking-[0.19em] text-[#f2bb57]";
const linkClass = "flex min-h-[42px] items-center transition-colors hover:text-[#ffca68] lg:min-h-[34px]";

/** @param {{ sabbath?: { name: string, time: string } }} props */
export const GlobalFooter = ({ sabbath }) => {
    const line = sabbath ?? sabbathTime();
    return (
        <footer data-testid="global-footer" className="relative bg-navy text-white">
            <div className="wrap pb-7 pt-[62px]">
                <div className="grid gap-[38px] text-sm leading-relaxed text-[#d0d9e2] min-[660px]:grid-cols-2 min-[1050px]:grid-cols-[1.25fr_.72fr_1fr_1.15fr] min-[1050px]:gap-[3vw]">
                    <div>
                        <EntityLockup dark />
                        <p className="my-5 max-w-[340px] text-[#becbd8]">
                            {CHURCH.entity} — bagian dari {CHURCH.fullName} sedunia. {CHURCH.tagline}.
                        </p>
                        {CHURCH.socials.length > 0 && (
                            <div className="flex gap-3">
                                {CHURCH.socials.map((s) => {
                                    const Icon = SOCIAL_ICONS[s.icon];
                                    return (
                                        <a
                                            key={s.label}
                                            href={s.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={s.label}
                                            data-testid={`footer-social-${s.icon}`}
                                            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-[#ffca68] hover:text-[#ffca68]"
                                        >
                                            <Icon className="h-4 w-4" aria-hidden="true" />
                                        </a>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <nav aria-label="Tautan cepat">
                        <h2 className={heading}>Jelajah</h2>
                        <ul className="grid grid-cols-2 gap-x-3 min-[1050px]:grid-cols-1">
                            {NAV_LINKS.map((link) => (
                                <li key={link.href}>
                                    <Link href={link.href} data-testid={`footer-link-${link.href === "/" ? "beranda" : link.href.slice(1)}`} className={linkClass}>
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                            <li>
                                <Link href="/notifikasi" data-testid="footer-link-notifikasi" className={linkClass}>
                                    Preferensi Notifikasi
                                </Link>
                            </li>
                        </ul>
                    </nav>

                    <div>
                        <h2 className={heading}>Kontak & Lokasi</h2>
                        <ul>
                            <li className="flex min-h-[42px] items-center gap-3">
                                <MapPin className="h-4 w-4 shrink-0 text-[#ebaf43]" aria-hidden="true" />
                                <span data-testid="footer-address">{CHURCH.address}</span>
                            </li>
                            {CHURCH.phone && (
                                <li>
                                    <a href={`tel:${CHURCH.phone.replace(/[^+\d]/g, "")}`} data-testid="footer-phone" className={`${linkClass} gap-3`}>
                                        <Phone className="h-4 w-4 shrink-0 text-[#ebaf43]" aria-hidden="true" />
                                        {CHURCH.phone}
                                    </a>
                                </li>
                            )}
                            {CHURCH.email && (
                                <li>
                                    <a href={`mailto:${CHURCH.email}`} data-testid="footer-email" className={`${linkClass} gap-3`}>
                                        <Mail className="h-4 w-4 shrink-0 text-[#ebaf43]" aria-hidden="true" />
                                        {CHURCH.email}
                                    </a>
                                </li>
                            )}
                            <li className="flex min-h-[42px] items-center gap-3">
                                <Clock className="h-4 w-4 shrink-0 text-[#ebaf43]" aria-hidden="true" />
                                <span data-testid="footer-sabbath">Sabat · {line.name} {line.time}</span>
                            </li>
                            <li>
                                <Link href="/kontak" className={`${linkClass} gap-3`}>
                                    <MessageCircle className="h-4 w-4 shrink-0 text-[#ebaf43]" aria-hidden="true" />
                                    Hubungi jemaat
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div>
                        <h2 className={heading}>Peta</h2>
                        <iframe
                            title="Peta lokasi GMAHK Rinegetan"
                            data-testid="footer-map"
                            src={`https://www.google.com/maps?q=${encodeURIComponent(CHURCH.mapsQuery)}&output=embed`}
                            className="block h-[195px] w-full rounded-xl border border-white/20 bg-[#143656] saturate-[.68]"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                        />
                        <a href={ROUTE_URL} target="_blank" rel="noopener noreferrer" className="on-navy link-arrow mt-2">
                            Buka rute
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </a>
                    </div>
                </div>

                <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-5 text-xs text-[#c6d0da]">
                    <p className="flex items-center gap-3">
                        <span className="text-[#ebaf43]">
                            <AdventistSymbol className="h-4 w-4" />
                        </span>
                        © {new Date().getFullYear()} {CHURCH.name} · {CHURCH.fullName}
                    </p>
                    <a href="#konten-utama" className="flex min-h-11 items-center gap-2 text-sm text-[#efbc61] hover:text-[#ffca68]">
                        Kembali ke atas
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </a>
                </div>
            </div>
        </footer>
    );
};
