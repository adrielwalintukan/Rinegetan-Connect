"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCw, RotateCcw } from "lucide-react";
import { FRAME_H, FRAME_W, MAX_TILT, MAX_ZOOM, clampOffset, drawFraming } from "@/lib/church/photo-framing";

const PREVIEW_W = 240;
const PREVIEW_H = (PREVIEW_W * FRAME_H) / FRAME_W;
const BUTTON = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-navy/20 px-4 text-sm font-semibold text-navy hover:bg-navy-50 disabled:opacity-50";

interface Props {
  /** Object URL of a chosen file, or the same-origin URL of a stored photo. */
  src: string;
  busy?: boolean;
  onCancel: () => void;
  /** Receives the framed 960x1200 JPEG. */
  onConfirm: (blob: Blob) => void;
}

/** Lets staff pick which part of a portrait shows: drag to move, zoom, straighten a tilted photo, turn by 90 degrees. */
export function PhotoAdjuster({ src, busy = false, onCancel, onConfirm }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState({ zoom: 1, tilt: 0, quarter: 0, ox: 0, oy: 0 });

  const deg = view.quarter * 90 + view.tilt;
  const size = useCallback(() => {
    const img = image.current;
    return img ? { w: img.naturalWidth, h: img.naturalHeight } : { w: 1, h: 1 };
  }, []);

  useEffect(() => {
    const img = new Image();
    img.onload = () => { image.current = img; setReady(true); };
    img.onerror = () => setFailed(true);
    img.src = src;
    return () => { img.onload = null; img.onerror = null; };
  }, [src]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!ready || !context || !image.current) return;
    const { w, h } = size();
    drawFraming(context, image.current, w, h, deg, view.zoom, view.ox, view.oy, PREVIEW_W, PREVIEW_H);
  }, [ready, view, deg, size]);

  const change = (next: Partial<typeof view>) => setView((prev) => {
    const merged = { ...prev, ...next };
    const { w, h } = size();
    // Moving, zooming or turning must never leave a gap at the edge of the frame.
    return { ...merged, ...clampOffset(w, h, merged.quarter * 90 + merged.tilt, merged.zoom, merged.ox, merged.oy) };
  });

  const confirm = () => {
    const out = document.createElement("canvas");
    out.width = FRAME_W;
    out.height = FRAME_H;
    const context = out.getContext("2d");
    if (!context || !image.current) return;
    const { w, h } = size();
    drawFraming(context, image.current, w, h, deg, view.zoom, view.ox, view.oy);
    out.toBlob((blob) => { if (blob) onConfirm(blob); }, "image/jpeg", 0.9);
  };

  if (failed) {
    return (
      <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
        Foto tidak bisa dibuka untuk diatur. <button type="button" onClick={onCancel} className="font-semibold underline">Tutup</button>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4" data-testid="photo-adjuster">
      <p className="text-xs text-slate-600">Geser foto untuk memilih bagian yang tampil. Gunakan Luruskan bila foto miring.</p>
      <canvas
        ref={canvas}
        width={PREVIEW_W}
        height={PREVIEW_H}
        aria-label="Pratinjau foto yang akan tampil"
        className="mx-auto block max-w-full touch-none cursor-grab rounded-xl bg-white shadow active:cursor-grabbing"
        style={{ aspectRatio: `${FRAME_W} / ${FRAME_H}`, width: PREVIEW_W }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const k = FRAME_W / e.currentTarget.getBoundingClientRect().width; // screen px to output px
          const dx = (e.clientX - drag.current.x) * k;
          const dy = (e.clientY - drag.current.y) * k;
          drag.current = { x: e.clientX, y: e.clientY };
          change({ ox: view.ox + dx, oy: view.oy + dy });
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(e) => {
          const step = 24;
          const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
          if (move) { e.preventDefault(); change({ ox: view.ox + move[0], oy: view.oy + move[1] }); }
        }}
        tabIndex={0}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-slate-700">
          Perbesar
          <input type="range" min={1} max={MAX_ZOOM} step={0.05} value={view.zoom} disabled={!ready || busy}
            onChange={(e) => change({ zoom: Number(e.target.value) })} className="mt-1 block w-full accent-navy" />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Luruskan ({view.tilt > 0 ? "+" : ""}{view.tilt}°)
          <input type="range" min={-MAX_TILT} max={MAX_TILT} step={0.5} value={view.tilt} disabled={!ready || busy}
            onChange={(e) => change({ tilt: Number(e.target.value) })} className="mt-1 block w-full accent-navy" />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BUTTON} disabled={!ready || busy} aria-label="Putar 90 derajat ke kiri" onClick={() => change({ quarter: view.quarter - 1 })}><RotateCcw className="h-4 w-4" aria-hidden="true" />Kiri</button>
        <button type="button" className={BUTTON} disabled={!ready || busy} aria-label="Putar 90 derajat ke kanan" onClick={() => change({ quarter: view.quarter + 1 })}><RotateCw className="h-4 w-4" aria-hidden="true" />Kanan</button>
        <button type="button" className={BUTTON} disabled={!ready || busy} onClick={() => setView({ zoom: 1, tilt: 0, quarter: 0, ox: 0, oy: 0 })}>Atur ulang</button>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-white">Batal</button>
        <button type="button" onClick={confirm} disabled={!ready || busy} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-semibold text-white shadow-sm hover:bg-navy/90 disabled:opacity-50">
          {busy ? "Mengunggah..." : "Pakai foto ini"}
        </button>
      </div>
    </div>
  );
}
