"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, ArrowUpRight, ArrowRight, ChevronDown } from "lucide-react";
import { EntityLockup } from "@/components/identity/EntityLockup";
import { AdventistSymbol } from "@/components/identity/AdventistSymbol";
import { NAV_GROUPS, NAV_LINKS, SERVANTS_BASE, SERVANT_PAGES } from "@/data/content";
import { sabbathTime } from "@/lib/weekly-schedule";
import { cn } from "@/lib/utils";

const ABOUT_HREF = "/tentang-kami";
const SERVANT_LINKS = [{ label: "Semua Pelayan Jemaat", href: SERVANTS_BASE }, ...SERVANT_PAGES];
const EASE = [0.22, 1, 0.36, 1];

const HEADER_CLASS = [
    "inset-x-0 top-0 z-50 sticky bg-navy text-white shadow-[0_1px_0_rgba(255,255,255,0.08)] transition-[background-color,box-shadow] duration-500",
    "[body:has([data-testid=hero])_&]:fixed",
    // Tailwind reads whole class names from source, so the long variant is spelled out for each utility.
    "[body:has([data-testid=hero])_&]:data-[scrolled=false]:data-[open=false]:bg-transparent",
    "[body:has([data-testid=hero])_&]:data-[scrolled=false]:data-[open=false]:bg-gradient-to-b",
    "[body:has([data-testid=hero])_&]:data-[scrolled=false]:data-[open=false]:from-navy-900/75",
    "[body:has([data-testid=hero])_&]:data-[scrolled=false]:data-[open=false]:via-navy-900/30",
    "[body:has([data-testid=hero])_&]:data-[scrolled=false]:data-[open=false]:to-transparent",
    "[body:has([data-testid=hero])_&]:data-[scrolled=false]:data-[open=false]:shadow-none",
].join(" ");

const Chevron = ({ open, className }) => (
    <ChevronDown aria-hidden="true" className={cn("h-[18px] w-[18px] shrink-0 transition-transform duration-300 motion-reduce:transition-none", open && "rotate-180", className)} />
);

/**
 * Pelayan Jemaat with its six groups: one expandable list, used in the desktop panel and in the phone menu.
 * Opens on click/tap and keyboard; in the desktop panel also on mouse hover (closing again only if hover opened it).
 */
const ServantGroup = ({ pathname, onNavigate, hover = false, tone }) => {
    const [open, setOpen] = useState(pathname.startsWith(SERVANTS_BASE) && !hover);
    const auto = useRef(false);
    const button = useRef(null);
    const canHover = () => hover && window.matchMedia("(hover: hover)").matches;
    return (
        <div
            data-testid="nav-link-pelayan-jemaat-group"
            onMouseEnter={() => { if (canHover() && !open) { auto.current = true; setOpen(true); } }}
            onMouseLeave={(e) => { if (auto.current && !e.currentTarget.contains(document.activeElement)) { auto.current = false; setOpen(false); } }}
            onKeyDown={(e) => {
                if (e.key !== "Escape" || !open) return;
                e.stopPropagation();
                setOpen(false);
                button.current?.focus();
            }}
        >
            <button
                ref={button}
                type="button"
                data-testid="nav-link-pelayan-jemaat"
                aria-expanded={open}
                aria-controls={`servants-${tone}`}
                onClick={() => { setOpen(auto.current || !open); auto.current = false; }}
                className={cn(
                    "flex min-h-[46px] w-full items-center justify-between gap-3 text-left font-[650]",
                    tone === "light" ? "border-t border-navy/15 text-[0.9375rem] hover:text-[#966213]" : "border-b border-white/15 text-base text-white aria-expanded:text-[#ffce78]"
                )}
            >
                Pelayan Jemaat
                <Chevron open={open} />
            </button>
            {open && (
                <ul id={`servants-${tone}`} aria-label="Pelayan Jemaat" className={cn("border-l-2 border-sabbath-500", tone === "light" ? "pl-5" : "mt-2 pl-3")}>
                    {SERVANT_LINKS.map((link) => (
                        <li key={link.href}>
                            <Link
                                href={link.href}
                                onClick={onNavigate}
                                aria-current={pathname === link.href ? "page" : undefined}
                                data-testid={link.slug ? `nav-link-${link.slug}` : undefined}
                                className={cn(
                                    "flex min-h-11 items-center justify-between gap-3 text-sm",
                                    tone === "light" ? "border-t border-navy/10 font-medium hover:text-[#8b5400]" : "text-[0.8125rem] text-white/90 hover:text-sabbath-400",
                                    pathname === link.href && (tone === "light" ? "text-[#8b5400]" : "text-sabbath-400")
                                )}
                            >
                                {link.label}
                                {tone === "light" && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

/** @param {{ sabbath?: { name: string, time: string } }} props time from Jadwal Rutin (public layout); fixed fallback elsewhere */
export const GlobalNav = ({ sabbath }) => {
    const [open, setOpen] = useState(false);
    const [openGroup, setOpenGroup] = useState(null);
    const [scrolled, setScrolled] = useState(false);
    const [aboutOpen, setAboutOpen] = useState(false);
    const pathname = usePathname();
    const isHome = pathname === "/";
    const menuButton = useRef(null);
    const sabbathLine = sabbath ?? sabbathTime();
    const closeMenu = () => {
        setOpen(false);
        setOpenGroup(null);
    };
    // Only the home hero sits under the header; everywhere else the header stays solid navy.
    // `transparent` only feeds data-nav-tone: the visual state is CSS (below), because the pathname that ISR on
    // Vercel renders with can be wrong, and React does not repair a mismatched class after hydration.
    const transparent = isHome && !scrolled && !open;

    // The About group starts collapsed, except when the visitor is already inside it.
    const toggleMenu = () => {
        if (!open) setAboutOpen(pathname.startsWith(ABOUT_HREF));
        setOpen((v) => !v);
    };

    useEffect(() => {
        document.body.style.overflow = open ? "hidden" : "";
        const onKey = (e) => {
            if (e.key !== "Escape") return;
            if (open) menuButton.current?.focus();
            setOpen(false);
            setOpenGroup(null);
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = "";
            window.removeEventListener("keydown", onKey);
        };
    }, [open]);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 24);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    // Close an open desktop panel when the page changes underneath it (adjusting state during render, not in an effect).
    const [panelPath, setPanelPath] = useState(pathname);
    if (panelPath !== pathname) {
        setPanelPath(pathname);
        setOpenGroup(null);
    }

    const canHover = () => window.matchMedia("(hover: hover)").matches;

    return (
        <>
            <header
                data-testid="global-nav"
                data-nav-tone={transparent ? "transparent" : "solid"}
                data-scrolled={scrolled ? "true" : "false"}
                data-open={open ? "true" : "false"}
                // Solid and sticky by default. A page that has the hero (the home page) overlays it instead and
                // stays clear until scrolled or the menu opens; :has() reads the DOM, so no JS or pathname is needed.
                // Joined without cn(): tailwind-merge treats the variant bg-transparent and bg-gradient-to-b as a conflict and drops one.
                className={HEADER_CLASS}
            >
                <div className="flex h-[4.5rem] w-full items-center justify-between gap-6 px-[clamp(18px,4.6vw,48px)] xl:h-[7.5rem]">
                    <EntityLockup dark compact plain onClick={closeMenu} />

                    <div className="hidden flex-col items-end gap-4 xl:flex">
                        <ul className="flex items-center gap-7 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-white/85">
                            <li>
                                <Link
                                    href="/kontak#berkunjung"
                                    onClick={closeMenu}
                                    data-testid="nav-cta-saya-ingin-berkunjung"
                                    className="transition-colors hover:text-sabbath-400"
                                >
                                    Kunjungi Gereja
                                </Link>
                            </li>
                            <li>
                                <Link href="/notifikasi" onClick={closeMenu} data-testid="nav-utility-notifikasi" className="transition-colors hover:text-sabbath-400">
                                    Notifikasi
                                </Link>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    data-testid="nav-utility-menu"
                                    aria-expanded={open}
                                    aria-controls="mobile-menu"
                                    onClick={toggleMenu}
                                    className="inline-flex items-center gap-2 uppercase tracking-[0.16em] transition-colors hover:text-sabbath-400"
                                >
                                    {open ? "Tutup" : "Menu"}
                                    {open ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Menu className="h-3.5 w-3.5" aria-hidden="true" />}
                                </button>
                            </li>
                        </ul>

                        <div className="flex items-center gap-8">
                            <nav aria-label="Navigasi utama" className="flex items-center gap-7">
                                {NAV_GROUPS.map((group) => {
                                    const expanded = openGroup === group.id;
                                    const active = group.links.some((link) => link.href === pathname || (link.children && pathname.startsWith(link.href)));
                                    return (
                                        <div
                                            key={group.id}
                                            className="relative"
                                            onMouseEnter={() => canHover() && setOpenGroup(group.id)}
                                            onMouseLeave={() => canHover() && setOpenGroup(null)}
                                            onBlur={(e) => {
                                                if (!e.currentTarget.contains(e.relatedTarget)) setOpenGroup(null);
                                            }}
                                        >
                                            <button
                                                type="button"
                                                data-testid={`nav-group-${group.id}`}
                                                aria-expanded={expanded}
                                                aria-controls={`nav-panel-${group.id}`}
                                                // Hover already opened it, so a mouse click (detail > 0) must not close it; keyboard and touch toggle.
                                                onClick={(e) => setOpenGroup(expanded && (e.detail === 0 || !canHover()) ? null : group.id)}
                                                className={cn(
                                                    "inline-flex items-center gap-1.5 border-b-2 py-1.5 font-serif text-[1.1875rem] transition-colors",
                                                    active ? "border-sabbath-400" : "border-transparent hover:border-white/40"
                                                )}
                                            >
                                                {group.label}
                                                <Chevron open={expanded} />
                                            </button>
                                            {expanded && (
                                                <div id={`nav-panel-${group.id}`} className="absolute -left-6 top-full pt-3">
                                                    <div className="max-h-[70dvh] w-[18.125rem] overflow-auto rounded-[10px] bg-[#fcfaf6] px-5 py-2 text-navy shadow-[0_16px_54px_rgba(0,21,43,0.25)]">
                                                        {group.links.map((link) =>
                                                            link.children ? (
                                                                <ServantGroup key={link.href} pathname={pathname} onNavigate={closeMenu} hover tone="light" />
                                                            ) : (
                                                                <Link
                                                                    key={link.href}
                                                                    href={link.href}
                                                                    prefetch={link.href === "/pelajari-alkitab" ? false : undefined}
                                                                    onClick={closeMenu}
                                                                    aria-current={pathname === link.href ? "page" : undefined}
                                                                    data-testid={link.testId}
                                                                    className={cn(
                                                                        "flex min-h-[46px] items-center justify-between gap-3 border-t border-navy/15 text-[0.9375rem] font-[650] first:border-t-0 hover:text-[#8b5400]",
                                                                        pathname === link.href && "text-[#8b5400]"
                                                                    )}
                                                                >
                                                                    {link.label}
                                                                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                                                </Link>
                                                            )
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </nav>
                            <Link
                                href="/pelajari-alkitab" prefetch={false}
                                onClick={closeMenu}
                                data-testid="nav-cta-pelajari-alkitab"
                                className="group inline-flex min-h-11 items-center gap-1.5 rounded-full bg-sabbath-500 px-6 py-2.5 text-sm font-semibold text-navy-900 transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-sabbath-400"
                            >
                                Pelajari Alkitab
                                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </Link>
                        </div>
                    </div>

                    <button
                        ref={menuButton}
                        type="button"
                        data-testid="mobile-menu-button"
                        aria-expanded={open}
                        aria-controls="mobile-menu"
                        aria-label={open ? "Tutup menu" : "Buka menu"}
                        onClick={toggleMenu}
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 text-white transition-colors hover:bg-white/10 xl:hidden"
                    >
                        <motion.span key={open ? "x" : "menu"} initial={{ rotate: open ? -65 : 0 }} animate={{ rotate: 0 }} transition={{ duration: 0.43 }}>
                            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                        </motion.span>
                    </button>
                </div>
            </header>

            <AnimatePresence>
                {open && (
                    <motion.div
                        id="mobile-menu"
                        data-testid="mobile-menu"
                        data-lenis-prevent
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.28 }}
                        className="fixed inset-0 top-[4.5rem] z-40 flex flex-col overflow-y-auto overscroll-contain bg-navy px-[clamp(18px,4.6vw,48px)] pb-[max(10px,env(safe-area-inset-bottom))] text-white xl:top-[7.5rem]"
                    >
                        <nav aria-label="Navigasi seluler" className="mx-auto w-full max-w-[81.25rem] pb-[clamp(10px,2.3dvh,24px)]">
                            {NAV_LINKS.map((link, i) => (
                                <motion.div
                                    key={link.href}
                                    initial={{ opacity: 0, y: 23 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 + 0.06 * i, duration: 0.5, ease: EASE }}
                                >
                                    {link.href === ABOUT_HREF ? (
                                        <button
                                            type="button"
                                            data-testid="mobile-about-toggle"
                                            aria-expanded={aboutOpen}
                                            aria-controls="mobile-about-list"
                                            onClick={() => setAboutOpen((v) => !v)}
                                            className={cn(
                                                "flex min-h-[clamp(44px,7.2dvh,65px)] w-full items-center justify-between gap-4 border-b border-white/10 text-left text-[clamp(19px,2.84dvh,25px)] font-bold leading-tight tracking-[-0.025em]",
                                                pathname.startsWith(ABOUT_HREF) ? "text-sabbath-400" : "text-white"
                                            )}
                                        >
                                            {link.label}
                                            <Chevron open={aboutOpen} className="h-6 w-6" />
                                        </button>
                                    ) : (
                                        <Link
                                            href={link.href}
                                            onClick={closeMenu}
                                            aria-current={pathname === link.href ? "page" : undefined}
                                            data-testid={`mobile-${link.testId}`}
                                            className={cn(
                                                "flex min-h-[clamp(44px,7.2dvh,65px)] items-center border-b border-white/10 text-[clamp(19px,2.84dvh,25px)] font-bold leading-tight tracking-[-0.025em] transition-[color,translate] duration-300 hover:translate-x-1.5 hover:text-sabbath-400 motion-reduce:hover:translate-x-0",
                                                pathname === link.href ? "text-sabbath-400" : "text-white"
                                            )}
                                        >
                                            {link.label}
                                        </Link>
                                    )}
                                    {link.href === ABOUT_HREF && aboutOpen && (
                                        <ul id="mobile-about-list" aria-label="Tentang Kami" className="border-b border-white/10 pb-3.5 pt-4">
                                            {[{ label: "Tentang Kami", href: ABOUT_HREF }].map((entry) => (
                                                <li key={entry.href} className="mb-2">
                                                    <Link
                                                        href={entry.href}
                                                        onClick={closeMenu}
                                                        aria-current={pathname === entry.href ? "page" : undefined}
                                                        className={cn(
                                                            "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
                                                            pathname === entry.href ? "border-sabbath-400 text-sabbath-400" : "border-white/25 text-white/90"
                                                        )}
                                                    >
                                                        {entry.label}
                                                    </Link>
                                                </li>
                                            ))}
                                            <li>
                                                <ServantGroup pathname={pathname} onNavigate={closeMenu} tone="dark" />
                                            </li>
                                        </ul>
                                    )}
                                </motion.div>
                            ))}
                        </nav>
                        <motion.div
                            initial={{ opacity: 0, y: 23 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.55, duration: 0.5, ease: EASE }}
                            className="mx-auto mb-4 mt-auto grid w-full max-w-[81.25rem] gap-[clamp(6px,1.25dvh,12px)] min-[960px]:flex min-[960px]:items-center"
                        >
                            <p className="flex min-h-[26px] items-center gap-3 font-mono text-[clamp(9px,2.5vw,11px)] uppercase tracking-[0.12em] text-sabbath-400 min-[960px]:mr-auto">
                                <AdventistSymbol className="h-6 w-6" />
                                Sabat · {sabbathLine.name} {sabbathLine.time}
                            </p>
                            <Link
                                href="/pelajari-alkitab" prefetch={false}
                                onClick={closeMenu}
                                data-testid="mobile-cta-pelajari-alkitab"
                                className="btn-sabbath min-h-11 w-full py-0 min-[960px]:w-auto"
                            >
                                Pelajari Alkitab
                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <div className="grid grid-cols-[1.4fr_1fr] gap-[clamp(6px,1.25dvh,12px)] min-[960px]:flex">
                                <Link
                                    href="/kontak#berkunjung"
                                    onClick={closeMenu}
                                    data-testid="mobile-cta-berkunjung"
                                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/25 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 min-[960px]:px-6"
                                >
                                    Saya Ingin Berkunjung
                                </Link>
                                <Link
                                    href="/notifikasi"
                                    onClick={closeMenu}
                                    data-testid="mobile-cta-notifikasi"
                                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/25 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 min-[960px]:px-6"
                                >
                                    Notifikasi
                                </Link>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};
