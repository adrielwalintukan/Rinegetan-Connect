/* eslint-disable @next/next/no-img-element -- the hero photo comes from Banner & Halaman through the media proxy. */
"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowDown, BookOpen } from "lucide-react";
import { AdventistSymbol } from "@/components/identity/AdventistSymbol";
import { CHURCH, IMAGES } from "@/data/content";
import { sabbathTime } from "@/lib/weekly-schedule";

const POSITION = { contain: "object-contain", top: "object-top", bottom: "object-bottom", center: "object-center" };

/**
 * C5–C7 hero kept in C14: the church photo rises from the bottom on phones (sky blends above it, edge fades to the
 * rail), fills the frame on desktop with the Sabbath rail standing on the right. Layout and motion live in globals.css
 * (`.hero-c14`); this component only feeds two CSS variables while the hero is on screen.
 * @param {{ sectionMedia?: any, sabbath?: { name: string, time: string } }} props
 */
export const Hero = ({ sectionMedia = null, sabbath }) => {
    const sectionRef = useRef(null);
    const introRef = useRef(null);
    const line = sabbath ?? sabbathTime();

    const heroSrc = sectionMedia?.home_hero?.image_url || sectionMedia?.home_hero?.url || IMAGES.hero.src;
    const heroAlt = sectionMedia?.home_hero?.alt_text || IMAGES.hero.alt;
    const fit = POSITION[sectionMedia?.home_hero?.object_position] || "";

    useEffect(() => {
        const section = sectionRef.current;
        const intro = introRef.current;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
        let frame = 0;
        const paint = () => {
            frame = 0;
            const y = window.scrollY;
            if (reduced.matches || y > window.innerHeight * 1.5) return;
            section.style.setProperty("--drift", `${Math.min(y * 0.085, 58)}px`);
            section.style.setProperty("--depth", String(1 + Math.min(1, y / window.innerHeight) * 0.019));
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(paint); };
        window.addEventListener("scroll", onScroll, { passive: true });
        // The heading replays its entrance when the hero comes back after it fully left (48 px margin, as sections).
        const watch = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) intro.classList.remove("away");
            else intro.classList.add("away");
        }, { rootMargin: "48px 0px" });
        watch.observe(intro);
        return () => {
            window.removeEventListener("scroll", onScroll);
            cancelAnimationFrame(frame);
            watch.disconnect();
        };
    }, []);

    return (
        <section ref={sectionRef} data-testid="hero" className="hero-c14 relative isolate flex min-h-[100svh] flex-col overflow-hidden text-white">
            <div aria-hidden="true" className="hero-sky" />
            <figure data-testid="hero-image-frame" className="hero-photo m-0">
                <img src={heroSrc} alt={heroAlt} fetchPriority="high" className={`${fit} motion-reduce:![transform:none]`} />
            </figure>
            <div aria-hidden="true" className="hero-veil" />

            <div ref={introRef} className="hero-intro">
                <p className="hero-overline">
                    {CHURCH.fullName} — {CHURCH.entity}
                </p>
                <h1 data-testid="hero-headline">
                    <span className="hero-line">Tempat Bertumbuh</span>
                    <span className="hero-line">
                        dalam <em>Iman</em>, Melayani,
                    </span>
                    <span className="hero-line">
                        dan <u>Bersama</u>.
                    </span>
                </h1>
                <p className="hero-lead">
                    Selamat datang di keluarga {CHURCH.name}. Mari beribadah, belajar Alkitab, dan melayani bersama setiap Sabat.
                </p>
                <div className="hero-actions">
                    <Link prefetch={false} href="/sekolah-sabat" data-testid="hero-cta-sekolah-sabat" className="hero-primary">
                        Pelajaran Sekolah Sabat
                        <BookOpen aria-hidden="true" />
                    </Link>
                    <a href="#jadwal" data-testid="hero-cta-jadwal" className="hero-schedule">
                        Jadwal
                        <ArrowDown aria-hidden="true" />
                    </a>
                </div>
            </div>

            <a href="#jadwal" data-testid="hero-sabbath-column" className="hero-rail" aria-label={`Jadwal Sabat, ${line.name} pukul ${line.time}`}>
                <span>Sabat · Jumat matahari terbenam sampai Sabtu matahari terbenam</span>
                <span>
                    {/* The church symbol keeps its original amber; logos are exempt from text contrast. */}
                    <span className="text-[#C98F26]">
                        <AdventistSymbol className="hero-symbol" />
                    </span>
                    <b>{line.time}</b>
                </span>
            </a>
        </section>
    );
};
