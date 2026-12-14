"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { FlyerImage } from "./FlyerImage";

export type FeedItem = {
  kind: string;
  id: string;
  title: string;
  summary: string;
  href: string;
  date_label: string;
  sort_at: string;
  image_url: string | null;
  image_alt: string;
};

export function AnnouncementBanner({ announcements }: { announcements: FeedItem[] }) {
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const count = announcements.length;

  useEffect(() => {
    if (count < 2 || hover || focus) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!motion.matches) setIndex(i => (i + 1) % count);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [count, hover, focus]);

  if (!count) return null;
  const current = index % count;
  const item = announcements[current];
  const arrow = "grid size-10 place-items-center rounded-full border border-white/30 hover:bg-white/10";
  return (
    <aside data-testid="announcement-banner" aria-label="Pengumuman jemaat terbaru" className="bg-navy text-white"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)} onBlur={e => setFocus(e.currentTarget.contains(e.relatedTarget))}>
      <div className="container-site grid gap-7 py-9 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)] lg:gap-12 lg:py-14">
        <div className="flex min-w-0 flex-col justify-center">
          <div aria-live="polite" aria-atomic="true">
            <Link href={item.href} className="group flex flex-col gap-6 sm:flex-row sm:items-center">
              {item.image_url && <FlyerImage src={item.image_url} alt={item.image_alt} aspect="aspect-[4/5]" className="w-32 shrink-0 rounded-xl sm:w-40" />}
              <div className="min-w-0">
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-sabbath-400">{item.kind}</p>
                <h2 className="my-4 font-serif text-4xl italic leading-tight group-hover:text-sabbath-400 sm:text-5xl">{item.title}</h2>
                <p className="text-sm text-white/80">{item.date_label}</p>
              </div>
            </Link>
          </div>
          {count > 1 && <div className="mt-6 flex flex-wrap items-center gap-1">
            <button className={arrow} aria-label="Sorotan sebelumnya" onClick={() => setIndex((current + count - 1) % count)}><ChevronLeft /></button>
            {announcements.map((entry, i) => (
              <button key={entry.href} aria-label={`Sorotan ${i + 1}: ${entry.title}`} aria-current={i === current}
                className="grid h-10 w-6 place-items-center" onClick={() => setIndex(i)}>
                <span className={`size-2 rounded-full ${i === current ? "bg-sabbath-400" : "bg-white/50"}`} />
              </button>
            ))}
            <button className={arrow} aria-label="Sorotan berikutnya" onClick={() => setIndex((current + 1) % count)}><ChevronRight /></button>
          </div>}
        </div>
        <div className="min-w-0 border-t border-white/20 pt-6 lg:border-l lg:border-t-0 lg:pl-9 lg:pt-0">
          <h3 className="mb-2 font-mono text-xs uppercase tracking-[0.18em] text-white/75">Pengumuman Jemaat</h3>
          {announcements.map((entry, i) => i !== current && (
            <Link key={entry.href} href={entry.href} className="block border-b border-white/15 py-3 font-medium hover:text-sabbath-400">{entry.title}</Link>
          ))}
          <Link href="/pengumuman" className="mt-5 inline-block font-semibold text-sabbath-400 hover:underline">Semua pengumuman →</Link>
        </div>
      </div>
    </aside>
  );
}
