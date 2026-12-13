/* eslint-disable @next/next/no-img-element -- media is served through /api/media/file, not next/image. */
"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2 } from "lucide-react";
import { MediaLightbox } from "@/components/media/MediaLightbox";
import type { PublicMediaAssetItem } from "@/lib/public/queries";

interface Props {
  src: string;
  alt: string;
  /** Click opens the full image. Leave off when the whole card is already a link. */
  zoomable?: boolean;
  className?: string;
  /** Tailwind aspect class of the frame. */
  aspect?: string;
  /** Extra classes for the sharp image, e.g. object-top to keep a landscape flyer clear of overlaid text. */
  imgClassName?: string;
}

/**
 * A flyer in a fixed frame: the image is shown whole (portrait or landscape) over a blurred copy of itself,
 * so the frame never shows a thin crop of a tall poster.
 */
export function FlyerImage({ src, alt, zoomable = false, className = "", aspect = "aspect-[16/9]", imgClassName = "" }: Props) {
  const [open, setOpen] = useState(false);
  const frame = (
    <>
      <img src={src} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl brightness-90" />
      <img src={src} alt={alt} loading="lazy" className={`relative h-full w-full object-contain ${imgClassName}`} />
    </>
  );

  if (!zoomable) {
    return <div className={`relative overflow-hidden bg-navy-900 ${aspect} ${className}`}>{frame}</div>;
  }

  const item = { id: src, storage_path: src, alt_text: alt, caption: null, public_download_enabled: false } as unknown as PublicMediaAssetItem;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Perbesar gambar: ${alt}`}
        className={`group relative block w-full cursor-zoom-in overflow-hidden bg-navy-900 ${aspect} ${className}`}
      >
        {frame}
        <span className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-navy shadow-sm transition group-hover:scale-105 motion-reduce:transition-none">
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
      {/* Portal: cards use transforms (Reveal, hover lift), which would trap a fixed overlay inside the card. */}
      {open && createPortal(
        <MediaLightbox isOpen currentIndex={0} items={[item]} onClose={() => setOpen(false)} onNavigate={() => undefined} />,
        document.body,
      )}
    </>
  );
}
