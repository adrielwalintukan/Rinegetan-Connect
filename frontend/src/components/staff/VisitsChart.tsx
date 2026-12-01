"use client";

import React, { useState } from "react";

interface Point { day: string; views: number }

const shortDay = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", day: "numeric", month: "short" });
const longDay = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const W = 600;
const H = 200;

/** Round the top gridline up to 1, 2 or 5 × 10^n so the axis reads cleanly. */
function niceMax(value: number) {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((step) => step * power >= value) ?? 10) * power;
}

/** Single-series area chart with a snapping crosshair; arrow keys move it, and a table carries every value. */
export function VisitsChart({ daily, total }: { daily: Point[]; total: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...daily.map((point) => point.views)));
  const x = (i: number) => (daily.length === 1 ? W / 2 : (i / (daily.length - 1)) * W);
  const y = (views: number) => H - (views / max) * H;
  const line = daily.map((point, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(point.views).toFixed(1)}`).join("");
  const area = `${line}L${W},${H}L0,${H}Z`;
  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setHover(Math.round(((event.clientX - box.left) / box.width) * (daily.length - 1)));
  };
  const point = hover === null ? null : daily[hover];
  const left = hover === null ? 0 : (x(hover) / W) * 100;
  const ticks = [0, max / 2, max];
  const labels = [0, Math.floor((daily.length - 1) / 2), daily.length - 1];

  return (
    <div>
      <div className="relative mt-4 pl-8">
        {ticks.map((tick) => (
          <span key={tick} className="absolute left-0 -translate-y-1/2 text-[0.6875rem] tabular-nums text-slate-500" style={{ top: `${(1 - tick / max) * 100}%` }} aria-hidden="true">
            {tick.toLocaleString("id-ID")}
          </span>
        ))}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-44 w-full touch-pan-y overflow-visible outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-navy/30 sm:h-52"
          role="img"
          tabIndex={0}
          aria-label={`Grafik kunjungan harian, total ${total} dalam ${daily.length} hari`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
            event.preventDefault();
            setHover((current) => {
              if (event.key === "Home") return 0;
              if (event.key === "End") return daily.length - 1;
              const from = current ?? daily.length - 1;
              return Math.min(daily.length - 1, Math.max(0, from + (event.key === "ArrowRight" ? 1 : -1)));
            });
          }}
        >
          <defs>
            <linearGradient id="visits-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#1B4468" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#1B4468" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((tick) => (
            <line key={tick} x1="0" x2={W} y1={y(tick)} y2={y(tick)} stroke="#e2e8f0" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray={tick === 0 ? undefined : "3 4"} />
          ))}
          <path d={area} fill="url(#visits-fill)" />
          <path d={line} fill="none" stroke="#1B4468" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="#94a3b8" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        </svg>
        {point && (
          <>
            <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-navy shadow" style={{ left: `calc(2rem + (100% - 2rem) * ${left / 100})`, top: `${(1 - point.views / max) * 100}%` }} aria-hidden="true" />
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-y-full whitespace-nowrap rounded-xl bg-navy-900 px-3 py-2 text-white shadow-lg"
              style={{ left: `calc(2rem + (100% - 2rem) * ${left / 100})`, transform: `translate(${left > 70 ? "-100%" : left < 30 ? "0" : "-50%"}, -100%)` }}
              aria-live="polite"
            >
              <p className="text-base font-bold tabular-nums">{point.views.toLocaleString("id-ID")} <span className="text-xs font-normal text-navy-100">kunjungan</span></p>
              <p className="text-[0.6875rem] text-navy-100">{longDay.format(at(point.day))}</p>
            </div>
          </>
        )}
      </div>
      <div className="mt-1.5 flex justify-between pl-8 text-[0.6875rem] text-slate-500" aria-hidden="true">
        {labels.map((i, n) => <span key={n}>{n === 2 ? "Hari ini" : shortDay.format(at(daily[i].day))}</span>)}
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-xs font-semibold text-navy underline-offset-4 hover:underline">Lihat tabel harian</summary>
        <div className="staff-scroll-light mt-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th scope="col" className="px-3 py-2 font-semibold">Tanggal</th><th scope="col" className="px-3 py-2 text-right font-semibold">Kunjungan</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {[...daily].reverse().map((row) => (
                <tr key={row.day}><td className="px-3 py-1.5 text-slate-700">{longDay.format(at(row.day))}</td><td className="px-3 py-1.5 text-right tabular-nums font-semibold text-navy">{row.views}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
