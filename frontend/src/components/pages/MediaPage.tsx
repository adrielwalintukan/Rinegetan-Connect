/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useMemo } from "react";
import { ArrowLeft, ArrowRight, Image as ImageIcon, Download, Loader2, Maximize2, Youtube } from "lucide-react";
import { toast } from "sonner";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { Reveal } from "@/components/motion/Reveal";
import { EmptyState } from "@/components/ui/EmptyState";
import { MediaLightbox } from "@/components/media/MediaLightbox";
import { getMediaPublicUrl } from "@/lib/media/url";
import { cn } from "@/lib/utils";
import { CHURCH } from "@/data/content";
import type { PublicMediaAlbumItem, PublicMediaAssetItem } from "@/lib/public/queries";
import { clientErrorMessage } from "@/lib/api/errors";

export interface MediaPageProps {
  initialAlbums?: PublicMediaAlbumItem[];
  initialAssets?: PublicMediaAssetItem[];
}

const CATEGORIES = [
  "Semua",
  "Ibadah",
  "Pemuda",
  "Sekolah Sabat",
  "Sosial",
  "Fellowship",
  "Umum",
] as const;

export default function MediaPage({
  initialAlbums = [],
  initialAssets = [],
}: MediaPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("Semua");
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number>(0);
  const [tab, setTab] = useState<"foto" | "album" | "video">("foto");
  const [downloadingAlbumId, setDownloadingAlbumId] = useState<string | null>(null);

  const handleDownloadAlbum = async (
    e: React.MouseEvent,
    albumId: string,
    albumTitle: string
  ) => {
    e.stopPropagation();
    if (downloadingAlbumId) return;

    try {
      setDownloadingAlbumId(albumId);
      toast.info(`Menyiapkan arsip ZIP untuk album "${albumTitle}"...`);
      const res = await fetch(`/api/media/download/album/${albumId}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Gagal mengunduh album.");
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rinegetan-album-${albumTitle.toLowerCase().replace(/[^a-z0-9]/g, "-")}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Album "${albumTitle}" berhasil diunduh.`);
    } catch (err: unknown) {
      const msg = clientErrorMessage(err, "Terjadi kesalahan saat mengunduh album.");
      toast.error(msg);
    } finally {
      setDownloadingAlbumId(null);
    }
  };

  const selectedAlbum = useMemo(
    () => initialAlbums.find((a) => a.id === selectedAlbumId) || null,
    [initialAlbums, selectedAlbumId]
  );

  // Filter assets based on active category and selected album
  const filteredAssets = useMemo(() => {
    return initialAssets.filter((asset) => {
      // 1. Album filter
      if (selectedAlbumId) {
        const matchesAlbum = asset.album_assets?.some(
          (aa) => aa.album_id === selectedAlbumId
        );
        if (!matchesAlbum) return false;
      }

      // 2. Category filter
      if (selectedCategory !== "Semua") {
        const targetCategory = selectedCategory.toLowerCase().replace(/\s+/g, "_");
        const matchesCategory =
          asset.category === targetCategory ||
          asset.album_assets?.some((aa) => aa.album?.category === targetCategory);
        if (!matchesCategory) return false;
      }

      return true;
    });
  }, [initialAssets, selectedAlbumId, selectedCategory]);

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const youtube = CHURCH.socials.find((social) => social.icon === "youtube");
  const tabs = [
    { id: "foto", label: "Foto" },
    { id: "album", label: "Album" },
    { id: "video", label: "Video" },
  ] as const;

  const grid = (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 lg:grid-cols-3">
      {filteredAssets.map((asset, index) => (
        <li key={asset.id} className={cn("min-w-0", index === 0 && "col-span-2 lg:col-span-2 lg:row-span-2")}>
          <Reveal delay={0.04 * (index % 6)} className="h-full">
            <button
              type="button"
              data-testid={`media-item-${asset.id}`}
              onClick={() => openLightbox(index)}
              aria-label={`Lihat foto: ${asset.alt_text}`}
              className="group block w-full text-left"
            >
              <span className={cn("relative block overflow-hidden rounded-[10px] bg-[#e7e4dc]", index === 0 ? "aspect-[1.65]" : "aspect-[1.4]")}>
                <img src={getMediaPublicUrl(asset.storage_path)} alt={asset.alt_text} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[800ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.04] motion-reduce:transition-none" />
                <span className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#081f37a6] text-white">
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </span>
              <span className={cn("mt-2.5 block font-bold tracking-[-0.02em] text-navy group-hover:underline group-hover:underline-offset-4", index === 0 ? "text-[1.3125rem]" : "text-[0.9375rem]")}>
                {asset.caption || asset.alt_text}
              </span>
            </button>
          </Reveal>
        </li>
      ))}
    </ul>
  );

  const empty = (
    <EmptyState
      icon={ImageIcon}
      title="Belum Ada Foto Dokumentasi"
      description={
        selectedAlbum || selectedCategory !== "Semua"
          ? "Tidak ada foto yang cocok dengan pilihan ini. Coba kategori lain."
          : "Belum ada arsip foto dokumentasi kegiatan yang diterbitkan untuk saat ini."
      }
      testId="empty-state-media"
    />
  );

  return (
    <section data-testid="media-page" className="pb-20 sm:pb-28">
      <PageHero
        eyebrow="Dokumentasi"
        title={<>Media <Accent>jemaat.</Accent></>}
        description="Arsip foto ibadah, pelayanan masyarakat, dan kegiatan keluarga besar GMAHK Jemaat Rinegetan."
      />
      <div className="wrap pt-6">
        <div role="tablist" aria-label="Jenis media" className="flex gap-1 border-b border-navy/15">
          {tabs.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              id={`media-tab-${entry.id}`}
              aria-selected={tab === entry.id}
              aria-controls={`media-panel-${entry.id}`}
              onClick={() => {
                setTab(entry.id);
                setSelectedAlbumId(null);
              }}
              className="-mb-px min-h-11 border-b-[3px] border-transparent px-2.5 text-[0.9375rem] font-semibold text-[#405569] hover:text-navy aria-selected:border-[#d99a2b] aria-selected:text-navy"
            >
              {entry.label}
            </button>
          ))}
        </div>

        {tab === "foto" && (
          <div role="tabpanel" id="media-panel-foto" aria-labelledby="media-tab-foto" className="pt-6">
            <div className="mb-5 flex items-center gap-3">
              <label htmlFor="media-category" className="text-sm text-[#405569]">Kategori</label>
              <select
                id="media-category"
                data-testid="media-filter"
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                className="min-h-11 rounded-[10px] border border-navy/20 bg-white px-3 text-[0.9375rem] font-semibold text-navy"
              >
                {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
              <span className="ml-auto text-sm text-[#405569]" aria-live="polite">{filteredAssets.length} foto</span>
            </div>
            {filteredAssets.length === 0 ? empty : grid}
          </div>
        )}

        {tab === "album" && (
          <div role="tabpanel" id="media-panel-album" aria-labelledby="media-tab-album" className="pt-6">
            {selectedAlbum ? (
              <>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <button type="button" onClick={() => setSelectedAlbumId(null)} className="link-arrow">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Semua album
                  </button>
                  {selectedAlbum.public_download_enabled && (
                    <button
                      type="button"
                      onClick={(e) => handleDownloadAlbum(e, selectedAlbum.id, selectedAlbum.title)}
                      disabled={downloadingAlbumId === selectedAlbum.id}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-60"
                    >
                      {downloadingAlbumId === selectedAlbum.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                      {downloadingAlbumId === selectedAlbum.id ? "Menyiapkan ZIP..." : "Unduh album (.zip)"}
                    </button>
                  )}
                </div>
                <p className="eyebrow-c14">{selectedAlbum.category.replace(/_/g, " ")} · {selectedAlbum.photo_count} foto</p>
                <h2 className="title-c14 mb-2 mt-2 text-[clamp(1.8rem,6vw,2.75rem)] text-navy">{selectedAlbum.title}</h2>
                {selectedAlbum.description && <p className="mb-6 max-w-prose text-[#405569]">{selectedAlbum.description}</p>}
                {filteredAssets.length === 0 ? empty : grid}
              </>
            ) : initialAlbums.length === 0 ? (
              <EmptyState icon={ImageIcon} title="Belum Ada Album" description="Album kegiatan akan tampil di sini setelah diterbitkan." testId="empty-state-album" />
            ) : (
              <ul className="grid min-[830px]:grid-cols-2 min-[830px]:gap-x-11">
                {initialAlbums.map((album, idx) => (
                  <li key={album.id} className="min-w-0 border-b border-navy/15">
                    <Reveal delay={0.05 * Math.min(idx, 3)}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory("Semua");
                          setSelectedAlbumId(album.id);
                        }}
                        className="group flex w-full gap-4 py-6 text-left"
                      >
                        <img src={getMediaPublicUrl(album.cover?.storage_path)} alt={`Sampul album: ${album.title}`} loading="lazy" className="aspect-[4/3] w-[38%] max-w-[190px] shrink-0 rounded-md bg-[#e7e4dc] object-cover" />
                        <span className="min-w-0 pt-1">
                          <span className="eyebrow-c14 block">{album.photo_count} foto · {new Date(album.occurred_on).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</span>
                          <span className="mt-2 block text-[1.1875rem] font-bold leading-snug tracking-[-0.03em] text-navy group-hover:underline group-hover:underline-offset-4">{album.title}</span>
                          <span className="link-arrow mt-1">Buka album <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                        </span>
                      </button>
                    </Reveal>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "video" && (
          <div role="tabpanel" id="media-panel-video" aria-labelledby="media-tab-video" className="max-w-prose pt-8">
            <p className="text-lg leading-[1.7] text-navy">Rekaman ibadah dan kegiatan jemaat dibagikan melalui kanal YouTube GMAHK Rinegetan.</p>
            {youtube && (
              <a href={youtube.href} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-white hover:bg-navy-700">
                <Youtube className="h-4 w-4" aria-hidden="true" /> Buka kanal YouTube
              </a>
            )}
          </div>
        )}
      </div>

      <MediaLightbox
        isOpen={lightboxOpen}
        currentIndex={lightboxIndex}
        items={filteredAssets}
        onClose={() => setLightboxOpen(false)}
        onNavigate={(idx) => setLightboxIndex(idx)}
      />
    </section>
  );
}
