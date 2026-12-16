/* eslint-disable @next/next/no-img-element -- photos come from the private-bucket proxy, not next/image. */
"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2 } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { MediaLightbox } from "@/components/media/MediaLightbox";
import { getMediaPublicUrl } from "@/lib/media/url";
import type { PublicMediaAssetItem } from "@/lib/public/queries";

/** Home gallery tiles (C14 "#galeri"): each opens the full photo, with arrows to the other photos shown here. */
export function GalleryGrid({ photos }: { photos: PublicMediaAssetItem[] }) {
  const [index, setIndex] = useState<number | null>(null);

  return (
    <>
      {/* C14: the first photo leads (full width on phones, a tall left tile from 900px); the others sit beside it. */}
      <ul className="grid grid-cols-2 gap-[9px] lg:h-[42vw] lg:max-h-[600px] lg:grid-cols-[2fr_1fr] lg:grid-rows-2 lg:gap-3.5">
        {photos.map((photo, i) => (
          <li key={photo.id} className={i === 0 ? "col-span-2 lg:col-span-1 lg:row-span-2" : ""}>
            <Reveal delay={0.065 * Math.min(i, 3)} className="h-full">
              <button
                type="button"
                data-testid={`gallery-photo-${photo.id}`}
                onClick={() => setIndex(i)}
                aria-label={`Lihat foto: ${photo.alt_text}`}
                className={`group relative block w-full cursor-zoom-in overflow-hidden rounded-[5px] bg-[#e7e4dc] lg:h-full lg:aspect-auto ${i === 0 ? "aspect-[1.6]" : "aspect-[1.3]"}`}
              >
                <img
                  src={getMediaPublicUrl(photo.storage_path)}
                  alt={photo.alt_text}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-[800ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.04] motion-reduce:transition-none"
                />
                <span className="absolute bottom-[11px] right-[11px] flex h-8 w-8 items-center justify-center rounded-full bg-[#081f37a6] text-white">
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            </Reveal>
          </li>
        ))}
      </ul>
      {/* Portal: Reveal and the hover lift use transforms, which would trap a fixed overlay inside the tile. */}
      {index !== null &&
        createPortal(
          <MediaLightbox isOpen currentIndex={index} items={photos} onClose={() => setIndex(null)} onNavigate={setIndex} />,
          document.body,
        )}
    </>
  );
}
