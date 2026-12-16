"use client";

import { useState } from "react";
import Link from "next/link";
import type { FeedItem } from "@/components/sections/AnnouncementBanner";
import { FlyerImage } from "@/components/sections/FlyerImage";

export function AnnouncementGrid({ items }: { items: FeedItem[] }) {
  const [filter, setFilter] = useState("Semua");
  const rows = items.filter(item => filter === "Semua" || item.kind === filter.toLowerCase());
  return (
    <div className="container-site pb-24">
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Jenis pengumuman">
        {["Semua", "Kegiatan", "Ibadah", "Pengumuman"].map(kind => (
          <button key={kind} aria-pressed={filter === kind} onClick={() => setFilter(kind)}
            className="min-h-11 rounded-full border border-navy/20 px-4 text-sm font-semibold text-navy aria-pressed:bg-navy aria-pressed:text-white">
            {kind}
          </button>
        ))}
      </div>
      {!rows.length && <p role="status" className="py-12 text-center text-slate-600">Belum ada pengumuman untuk pilihan ini. Silakan kembali nanti.</p>}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(item => (
          <Link href={item.href} key={item.href} className="card-surface flex min-w-0 flex-col overflow-hidden rounded-2xl border border-navy/10 [overflow-wrap:anywhere] hover:border-sabbath-500">
            {item.image_url && <FlyerImage src={item.image_url} alt={item.image_alt} />}
            <div className="flex flex-1 flex-col p-6">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-sabbath-700">{item.kind}</p>
              <h2 className="my-3 font-serif text-3xl font-semibold italic text-navy">{item.title}</h2>
              <p className="mb-5 leading-relaxed text-slate-600">{item.summary}</p>
              <p className="mt-auto border-t border-navy/10 pt-4 text-sm font-medium text-navy">{item.date_label}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
