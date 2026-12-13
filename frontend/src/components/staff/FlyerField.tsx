"use client";

import React, { useId, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { clientErrorMessage } from "@/lib/api/errors";
import { flyerFields } from "@/lib/media/flyer";
import { getMediaPublicUrl } from "@/lib/media/url";
import { PHOTO_ACCEPT, PHOTO_ENDPOINT, photoProblem } from "@/lib/church/servant-photo";
import { shrinkForUpload } from "./MediaUploadDialog";
import type { MediaAsset } from "@/types/media";

interface Props {
  value: string;
  onChange: (assetId: string) => void;
  assets: MediaAsset[];
  /** Title of the event or service, used for the image's alt text. */
  title: string;
  disabled?: boolean;
}

/**
 * Optional flyer: upload one straight from the form (kept out of the gallery) or pick an image already in Media.
 * Portrait and landscape flyers are both shown whole (object-contain).
 */
export function FlyerField({ value, onChange, assets, title, disabled = false }: Props) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const [uploaded, setUploaded] = useState<MediaAsset[]>([]);
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const choices = [...uploaded, ...assets].filter(
    (asset, index, all) =>
      asset.status === "published" && asset.consent_status === "approved" && !asset.hidden_at && asset.category !== "pelayan"
      && all.findIndex((other) => other.id === asset.id) === index,
  );
  const current = choices.find((asset) => asset.id === value) ?? null;
  const busy = disabled || uploading;

  const upload = async (file: File) => {
    setProblem(null);
    const reason = photoProblem(file);
    if (reason) return setProblem(reason.replace("foto", "gambar"));
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", await shrinkForUpload(file), "flyer.jpg");
      for (const [name, field] of Object.entries(flyerFields(title))) body.append(name, field);
      const response = await fetch(PHOTO_ENDPOINT, { method: "POST", body });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.data) throw new Error(typeof json.message === "string" ? json.message : "Flyer gagal diunggah. Silakan coba lagi.");
      setUploaded((prev) => [json.data as MediaAsset, ...prev]);
      onChange(json.data.id);
      if (json.warning) setProblem(String(json.warning));
    } catch (err) {
      setProblem(clientErrorMessage(err, "Flyer gagal diunggah. Silakan coba lagi."));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  return (
    <fieldset className="rounded-xl border border-slate-200 p-3 sm:p-4" aria-describedby={`${id}-help`}>
      <legend className="px-1 text-sm font-semibold text-slate-700">Flyer <span className="font-normal text-slate-500">(opsional)</span></legend>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="relative aspect-[4/5] w-28 shrink-0 overflow-hidden rounded-xl bg-navy-50">
          {current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={getMediaPublicUrl(current.storage_path)} alt={current.alt_text} className="h-full w-full object-contain" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs text-slate-500">Tanpa flyer</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={busy} className="mt-1 h-4 w-4 shrink-0 accent-navy" />
            <span>Gambar ini boleh ditampilkan di situs gereja (orang yang tampil di dalamnya sudah setuju).</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <input ref={fileInput} type="file" accept={PHOTO_ACCEPT} className="sr-only" tabIndex={-1} aria-label="Pilih berkas flyer"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); }} />
            <button type="button" onClick={() => fileInput.current?.click()} disabled={!consent || busy}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-navy/20 px-4 text-sm font-semibold text-navy hover:bg-navy-50 disabled:opacity-50">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />{uploading ? "Mengunggah..." : current ? "Ganti flyer" : "Unggah flyer"}
            </button>
            {current && (
              <button type="button" onClick={() => onChange("")} disabled={busy}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
                <Trash2 className="h-4 w-4" aria-hidden="true" />Lepas flyer
              </button>
            )}
          </div>
        </div>
      </div>
      <p id={`${id}-help`} className="mt-3 text-xs text-slate-500">
        {consent ? "Pilih gambar JPG, PNG, atau WebP; potret maupun landscape tampil utuh." : "Centang persetujuan dulu untuk mengaktifkan tombol unggah."} Flyer yang diunggah di sini tidak muncul di galeri Media.
      </p>
      {problem && <p role="alert" className="mt-2 break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">{problem}</p>}
      {choices.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-xs font-semibold text-navy underline-offset-4 hover:underline">Pilih dari gambar di Media</summary>
          <SelectDropdown label="Gambar di Media" name="flyer_asset_id" value={value} onChange={(next) => onChange(String(next ?? ""))} disabled={busy}
            placeholder="Tanpa flyer"
            options={[{ value: "", label: "Tanpa flyer" }, ...choices.map((asset) => ({ value: asset.id, label: asset.alt_text || "Gambar", description: asset.caption || undefined }))]}
            helperText="Hanya gambar Terbit dengan izin yang bisa dipilih." />
        </details>
      )}
    </fieldset>
  );
}
