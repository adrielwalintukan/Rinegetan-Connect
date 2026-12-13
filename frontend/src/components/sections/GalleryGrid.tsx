/* eslint-disable @next/next/no-img-element -- photos come from the private-bucket proxy, not next/image. */
"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2 } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { MediaLightbox } from "@/components/media/MediaLightbox";
import { getMediaPublicUrl } from "@/lib/media/url";
import type { PublicMediaAssetItem } from "@/lib/public/queries";

/** Home gallery tiles: each opens the full photo, with arrows to the other photos shown here. */
export function GalleryGrid({ photos }: { photos: PublicMediaAssetItem[] }) {
  const [index, setIndex] = useState<number | null>(null);

  return (
    <>
      <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <Reveal delay={0.06 * i} className="">
              <button
                type="button"
                data-testid={`gallery-photo-${photo.id}`}
                onClick={() => setIndex(i)}
                aria-label={`Lihat foto: ${photo.alt_text}`}
                className="group relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-2xl bg-navy-100 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sabbath-400 focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <img
                  src={getMediaPublicUrl(photo.storage_path)}
                  alt={photo.alt_text}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transition-none"
                />
                <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-navy opacity-90 shadow-sm transition group-hover:scale-105 group-hover:opacity-100 motion-reduce:transition-none">
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                {photo.caption && (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-900/90 to-transparent p-3 text-left text-xs text-white/90">
                    {photo.caption}
                  </span>
                )}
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
