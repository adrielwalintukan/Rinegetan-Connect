"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

/** Opens the device share sheet; where there is none, copies the page link and says so. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      // A dismissed share sheet rejects; nothing to report.
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  return (
    <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-white hover:bg-navy-700">
      <Share2 className="h-4 w-4" aria-hidden="true" />
      <span aria-live="polite">{copied ? "Tautan disalin" : "Bagikan"}</span>
    </button>
  );
}
