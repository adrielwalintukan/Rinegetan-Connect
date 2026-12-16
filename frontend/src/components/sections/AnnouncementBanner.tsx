"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Church, Megaphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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

const KIND_LABEL: Record<string, string> = { pengumuman: "Pengumuman", kegiatan: "Kegiatan", ibadah: "Ibadah" };
const KIND_ICON = { pengumuman: Megaphone, kegiatan: CalendarDays, ibadah: Church };

/**
 * C14 highlight: one large item turns every ~6 s, the others are rows beside it.
 * Rotation pauses on mouse hover, keyboard focus, a hidden tab, or reduced motion, and stops for the visit once the
 * visitor picks an item (dot, arrow or swipe): that choice is the way to stop the motion (WCAG 2.2.2), as the owner
 * asked for no separate play/pause button.
 */
export function AnnouncementBanner({ announcements }: { announcements: FeedItem[] }) {
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [stopped, setStopped] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const count = announcements.length;
  const rotating = count > 1 && !stopped;

  useEffect(() => {
    if (!rotating || hover || focus) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!motion.matches && !document.hidden) setIndex(i => (i + 1) % count);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [count, rotating, hover, focus]);

  if (!count) return null;
  const current = index % count;
  const item = announcements[current];
  const pick = (i: number) => { setStopped(true); setIndex((i + count) % count); };
  const ring = "grid size-11 place-items-center rounded-full border border-white/30 transition-colors hover:bg-white/10";

  return (
    <aside data-testid="announcement-banner" aria-label="Pengumuman jemaat terbaru" className="on-navy border-t border-white/10 bg-navy-900 text-white"
      onPointerEnter={e => setHover(e.pointerType === "mouse")} onPointerLeave={() => setHover(false)}
      onFocus={e => setFocus(e.target.matches(":focus-visible"))} onBlur={e => setFocus(e.currentTarget.contains(e.relatedTarget))}>
      <div className="wrap grid gap-5 py-[26px] pb-[30px] [overflow-wrap:anywhere] min-[900px]:grid-cols-2 min-[900px]:items-center min-[900px]:gap-[7vw] min-[900px]:py-[46px] lg:grid-cols-[1.15fr_1fr] lg:items-stretch lg:gap-x-[4vw] lg:gap-y-6 lg:py-14">
        <h2 className="eyebrow-c14 min-[900px]:col-span-2">Pengumuman Jemaat</h2>
        <div className="min-w-0 lg:flex lg:flex-col lg:rounded-[18px] lg:bg-white/[0.045] lg:p-7 lg:ring-1 lg:ring-white/10">
          {/* Announced only when the visitor drives it; while it turns by itself it stays quiet. */}
          <div aria-live={rotating ? "off" : "polite"} aria-atomic="true" className="touch-pan-y select-none"
            onTouchStart={e => { swipe.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
            onTouchEnd={e => {
              const start = swipe.current; swipe.current = null;
              if (!start || count < 2) return;
              const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (e.cancelable) e.preventDefault(); pick(current + (dx < 0 ? 1 : -1)); }
            }}
            onPointerDown={e => { if (e.pointerType === "mouse" && e.button === 0) swipe.current = { x: e.clientX, y: e.clientY }; dragged.current = false; }}
            onPointerUp={e => {
              if (e.pointerType !== "mouse" || !swipe.current || count < 2) return;
              const dx = e.clientX - swipe.current.x; swipe.current = null;
              if (Math.abs(dx) > 40) { dragged.current = true; pick(current + (dx < 0 ? 1 : -1)); }
            }}
            onClickCapture={e => { if (dragged.current) { e.preventDefault(); dragged.current = false; } }}
            onDragStart={e => e.preventDefault()}>
            <Link key={item.href} href={item.href} className="group flex min-h-[139px] w-full items-center gap-[18px] text-left motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
              {item.image_url && <FlyerImage src={item.image_url} alt={item.image_alt} aspect="aspect-[4/5]" className="w-[28%] max-w-[174px] shrink-0 rounded-md bg-[#122f4b] lg:w-[34%] lg:max-w-[230px] lg:rounded-xl lg:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)]" />}
              <span className="min-w-0">
                <span className="eyebrow-c14 block">{KIND_LABEL[item.kind] ?? item.kind}</span>
                <span className="my-2 block font-serif text-[clamp(29px,7.4vw,49px)] font-semibold italic leading-[1.04] tracking-[-0.02em] group-hover:text-sabbath-400 lg:text-[clamp(2.25rem,3.1vw,3.25rem)]">{item.title}</span>
                {item.summary && <span className="mb-3 hidden text-[0.9375rem] leading-relaxed text-white/75 lg:line-clamp-2">{item.summary}</span>}
                <span className="flex items-center gap-2 text-[13px] text-white/85 lg:text-sm"><CalendarDays className="hidden size-4 shrink-0 text-[#f5c464] lg:block" aria-hidden="true" />{item.date_label}</span>
                <span className="link-arrow mt-4 hidden lg:inline-flex">Selengkapnya <ArrowRight className="size-[19px]" aria-hidden="true" /></span>
              </span>
            </Link>
          </div>
          {count > 1 && <div className="my-1.5 flex items-center justify-center gap-[13px] min-[900px]:my-5 min-[900px]:justify-start lg:mb-0 lg:mt-auto lg:pt-6">
            <button className={`${ring} hidden min-[900px]:grid`} aria-label="Sorotan sebelumnya" onClick={() => pick(current - 1)}><ArrowLeft className="size-[19px]" aria-hidden="true" /></button>
            <div className="flex">
              {announcements.map((entry, i) => (
                <button key={entry.href} aria-label={`Sorotan ${i + 1}: ${entry.title}`} aria-current={i === current}
                  className="grid h-11 w-[30px] place-items-center" onClick={() => pick(i)}>
                  <span className={`block h-[7px] rounded-full transition-[width] duration-200 ${i === current ? "w-[19px] bg-[#f5c464]" : "w-[7px] bg-white/45"}`} />
                </button>
              ))}
            </div>
            <button className={`${ring} hidden min-[900px]:grid`} aria-label="Sorotan berikutnya" onClick={() => pick(current + 1)}><ArrowRight className="size-[19px]" aria-hidden="true" /></button>
          </div>}
        </div>
        <div className="min-w-0">
          {announcements.map((entry, i) => {
            if (i === current) return null;
            const Icon = KIND_ICON[entry.kind as keyof typeof KIND_ICON] ?? Megaphone;
            return (
              <Link key={entry.href} href={entry.href} className="row-c14 lg:gap-4 lg:rounded-xl lg:border-white/10 lg:px-3 lg:py-3 lg:transition-colors lg:hover:bg-white/[0.06] lg:hover:no-underline">
                {/* Desktop rows carry a thumbnail, the kind and the date; phones keep the plain C14 row. */}
                <span aria-hidden="true" className="hidden h-[4.5rem] w-14 shrink-0 overflow-hidden rounded-lg bg-[#122f4b] lg:block">
                  {entry.image_url
                    // eslint-disable-next-line @next/next/no-img-element -- flyers come from the media proxy.
                    ? <img src={entry.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    : <span className="flex h-full w-full items-center justify-center text-[#f5c464]"><Icon className="size-5" strokeWidth={1.6} /></span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="eyebrow-c14 hidden lg:block">{KIND_LABEL[entry.kind] ?? entry.kind}</span>
                  <span className="block lg:mt-1 lg:text-base lg:font-bold lg:leading-snug">{entry.title}</span>
                  <span className="hidden text-[13px] font-normal text-white/70 lg:mt-1 lg:block">{entry.date_label}</span>
                </span>
                <ArrowRight className="size-[19px]" aria-hidden="true" />
              </Link>
            );
          })}
          <Link href="/pengumuman" className="link-arrow mt-4 lg:mt-5 lg:px-3">Semua pengumuman <ArrowRight className="size-[19px]" aria-hidden="true" /></Link>
        </div>
      </div>
    </aside>
  );
}
