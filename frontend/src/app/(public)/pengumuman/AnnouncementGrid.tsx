"use client";

import { useState } from "react";
import { CalendarDays, Church, Megaphone } from "lucide-react";
import type { FeedItem } from "@/components/sections/AnnouncementBanner";
import { BulletinTabs } from "@/components/sections/BulletinTabs";
import { BulletinRow } from "@/components/sections/BulletinRow";
import { Reveal } from "@/components/motion/Reveal";

const KINDS: Record<string, { label: string; action: string; Icon: typeof Megaphone }> = {
  kegiatan: { label: "Kegiatan", action: "Lihat kegiatan", Icon: CalendarDays },
  ibadah: { label: "Ibadah", action: "Lihat jadwal", Icon: Church },
  pengumuman: { label: "Pengumuman", action: "Baca pengumuman", Icon: Megaphone },
};

/** C14 bulletin: tabs, kind filter, then ruled rows with a 4:5 flyer or a navy tile, two columns from 830px. */
export function AnnouncementGrid({ items }: { items: FeedItem[] }) {
  const [filter, setFilter] = useState("Semua");
  const rows = items.filter(item => filter === "Semua" || item.kind === filter.toLowerCase());
  return (
    <div className="wrap pb-20 pt-6 sm:pb-24">
      <BulletinTabs current="/pengumuman" />
      <div className="my-6 flex flex-wrap gap-2" role="group" aria-label="Jenis pengumuman">
        {["Semua", "Kegiatan", "Ibadah", "Pengumuman"].map(kind => (
          <button key={kind} type="button" aria-pressed={filter === kind} onClick={() => setFilter(kind)}
            className="min-h-11 rounded-full border border-navy/20 px-4 text-sm font-semibold text-navy hover:bg-[#efece4] aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white">
            {kind}
          </button>
        ))}
      </div>
      {!rows.length && <p role="status" className="border-y border-navy/15 py-10 text-[#405569]">Belum ada pengumuman untuk pilihan ini. Silakan kembali nanti.</p>}
      <ul className="grid min-[830px]:grid-cols-2 min-[830px]:gap-x-11 lg:grid-cols-3 lg:gap-6 lg:pt-2">
        {rows.map((item, i) => {
          const kind = KINDS[item.kind] ?? KINDS.pengumuman;
          return (
            <li key={item.href} className="min-w-0 border-b border-navy/15 lg:rounded-2xl lg:border-0 lg:bg-white lg:px-5 lg:shadow-[0_1px_2px_rgba(8,31,55,0.06),0_12px_32px_-20px_rgba(8,31,55,0.35)] lg:ring-1 lg:ring-navy/[0.08] lg:transition-[transform,box-shadow] lg:duration-300 lg:hover:-translate-y-1 lg:hover:shadow-[0_2px_4px_rgba(8,31,55,0.06),0_24px_48px_-24px_rgba(8,31,55,0.45)] motion-reduce:lg:transition-none motion-reduce:lg:hover:translate-y-0">
              <Reveal delay={0.065 * Math.min(i % 6, 3)}>
                <BulletinRow href={item.href} image={item.image_url} imageAlt={item.image_alt} Icon={kind.Icon} label={kind.label} title={item.title} date={item.date_label} action={kind.action} />
              </Reveal>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
