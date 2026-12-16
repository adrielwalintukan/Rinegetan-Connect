/* eslint-disable @next/next/no-img-element -- photos come from the private-bucket proxy. */
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight, Download, ZoomIn, ZoomOut } from "lucide-react";
import { getMediaPublicUrl } from "@/lib/media/url";
import { afterLift, clampPan, rescale, swipeAction, toggleZoom, MIN_ZOOM } from "@/lib/media/viewer-gestures";
import type { PublicMediaAssetItem } from "@/lib/public/queries";

export interface MediaLightboxProps {
  isOpen: boolean;
  currentIndex: number;
  items: PublicMediaAssetItem[];
  onClose: () => void;
  onNavigate: (index: number) => void;
}

type View = { scale: number; x: number; y: number };
const RESET: View = { scale: 1, x: 0, y: 0 };

/**
 * C12 photo viewer: full screen, thumbnails, swipe between photos, double tap (2.4×), pinch up to 5×, drag to pan,
 * swipe down to close; keys ←/→, +/−/0 and Escape. Focus returns to the opener on close.
 * Download appears only for photos whose download the church allowed.
 */
export const MediaLightbox: React.FC<MediaLightboxProps> = ({ isOpen, currentIndex, items, onClose, onNavigate }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startX: number; startY: number; view: View; pinch?: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const [view, setView] = useState<View>(RESET);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [shownIndex, setShownIndex] = useState(currentIndex);
  const currentItem = items[currentIndex];

  // A new photo starts unzoomed (adjusting state during render, not in an effect).
  if (shownIndex !== currentIndex) {
    setShownIndex(currentIndex);
    setView(RESET);
  }

  const go = useCallback(
    (step: number) => {
      if (items.length <= 1) return;
      onNavigate((currentIndex + step + items.length) % items.length);
    },
    [currentIndex, items.length, onNavigate],
  );

  // A pan that fits a bigger zoom can push the photo off screen at a smaller one, so every zoom re-clamps it.
  const zoomTo = useCallback((scale: number | ((current: number) => number)) => {
    const rect = surfaceRef.current?.getBoundingClientRect();
    setView((prev) => rescale(prev, typeof scale === "function" ? scale(prev.scale) : scale, rect?.width ?? 1, rect?.height ?? 1));
  }, []);

  // Focus moves only when the viewer opens or closes, not on every photo change.
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [isOpen]);

  // Re-attached when the photo changes, so arrow keys always step from the photo on screen.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "+" || e.key === "=") {
        zoomTo((current) => current + 0.5);
      } else if (e.key === "-") {
        zoomTo((current) => current - 0.5);
      } else if (e.key === "0") {
        setView(RESET);
      } else if (e.key === "Tab" && dialogRef.current) {
        // Keep keyboard focus inside the viewer.
        // Only controls on screen: Perbesar/Perkecil are display:none below sm.
        const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")].filter((el) => el.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, go, onClose, zoomTo]);

  useEffect(() => {
    thumbsRef.current?.querySelector<HTMLElement>("[aria-current='true']")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [currentIndex]);

  if (!isOpen || !currentItem) return null;

  const box = () => surfaceRef.current?.getBoundingClientRect() ?? { width: 1, height: 1 };
  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = { startX: e.clientX, startY: e.clientY, view, moved: false, pinch: pointers.current.size === 2 ? distance() : undefined };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
    if (pointers.current.size === 2 && g.pinch) {
      zoomTo(g.view.scale * (distance() / g.pinch));
    } else if (g.view.scale > MIN_ZOOM) {
      const { width, height } = box();
      setView({ scale: g.view.scale, x: clampPan(g.view.x + dx, g.view.scale, width), y: clampPan(g.view.y + dy, g.view.scale, height) });
    } else if (pointers.current.size === 1) {
      setDrag({ x: dx, y: Math.max(0, dy) });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (pointers.current.size > 0) {
      const [rest] = [...pointers.current.values()];
      gesture.current = afterLift(g, rest, view);
      return;
    }
    gesture.current = null;
    setDrag({ x: 0, y: 0 });
    if (!g.moved) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        lastTap.current = 0;
        zoomTo(toggleZoom(view.scale));
      } else {
        lastTap.current = now;
      }
      return;
    }
    if (g.view.scale > MIN_ZOOM || g.pinch) return;
    const action = swipeAction(e.clientX - g.startX, e.clientY - g.startY);
    if (action === "next") go(1);
    else if (action === "prev") go(-1);
    else if (action === "close") onClose();
  };

  const album = currentItem.album_assets?.[0]?.album;
  const caption = currentItem.caption || currentItem.alt_text;
  const fade = drag.y ? Math.max(0.35, 1 - drag.y / 400) : 1;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Penampil foto: ${caption}`}
      className="fixed inset-0 z-[70] flex select-none flex-col text-white"
      style={{ backgroundColor: `rgba(2, 14, 28, ${0.97 * fade})` }}
    >
      <div className="flex items-center justify-between gap-3 px-3 py-2 sm:px-5">
        <p className="min-w-0 truncate font-mono text-xs uppercase tracking-[0.14em] text-[#ffcb68]" aria-live="polite">
          {currentIndex + 1} / {items.length}
          {album?.title && <span className="normal-case tracking-normal text-white/75"> · {album.title}</span>}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => zoomTo(view.scale - 0.5)} aria-label="Perkecil" disabled={view.scale <= MIN_ZOOM} className="hidden h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40 sm:flex">
            <ZoomOut className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => zoomTo(view.scale + 0.5)} aria-label="Perbesar" className="hidden h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 sm:flex">
            <ZoomIn className="h-5 w-5" aria-hidden="true" />
          </button>
          {currentItem.public_download_enabled && (
            <a href={`/api/media/download/${currentItem.id}`} download aria-label="Unduh foto ini" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10">
              <Download className="h-5 w-5" aria-hidden="true" />
            </a>
          )}
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Tutup penampil foto" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 hover:bg-white/10">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={surfaceRef}
          className="absolute inset-0 flex touch-none items-center justify-center overflow-hidden"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={(e) => e.preventDefault()}
          style={{ cursor: view.scale > MIN_ZOOM ? "grab" : "zoom-in" }}
        >
          <img
            key={currentItem.id}
            src={getMediaPublicUrl(currentItem.storage_path)}
            alt={currentItem.alt_text}
            draggable={false}
            className="max-h-full max-w-full object-contain motion-safe:transition-transform motion-safe:duration-150"
            style={{ transform: `translate(${view.x + drag.x}px, ${view.y + drag.y}px) scale(${view.scale})` }}
          />
        </div>
        {items.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Foto sebelumnya" className="absolute left-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 hover:bg-black/55 sm:flex">
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Foto selanjutnya" className="absolute right-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 hover:bg-black/55 sm:flex">
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      <div className="px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 text-center">
        <p className="mx-auto max-w-2xl text-[clamp(1rem,4.4vw,1.25rem)] font-semibold leading-snug">{caption}</p>
        <p className="mt-1 text-xs text-white/65">Ketuk dua kali atau cubit untuk memperbesar · geser untuk berpindah · geser ke bawah untuk menutup</p>
        {items.length > 1 && (
          <div ref={thumbsRef} className="mx-auto mt-3 flex max-w-3xl gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Pilih foto">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(i)}
                aria-label={`Foto ${i + 1}: ${item.alt_text}`}
                aria-current={i === currentIndex ? "true" : undefined}
                className="h-12 w-16 shrink-0 overflow-hidden rounded-md opacity-55 ring-[#ffcb68] transition-opacity hover:opacity-90 aria-[current=true]:opacity-100 aria-[current=true]:ring-2"
              >
                <img src={getMediaPublicUrl(item.storage_path)} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
