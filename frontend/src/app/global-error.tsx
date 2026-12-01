"use client";

import "./globals.css";
import { useEffect } from "react";
import { SystemErrorCard } from "@/components/sections/ErrorPage";

// Last resort when the root layout itself fails: it replaces <html>, so it renders its own document.
export default function GlobalError({ error, reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="id">
      <body className="font-sans antialiased">
        <SystemErrorCard
          title="Situs sedang mengalami kendala"
          description="Kami tidak dapat memuat situs untuk sementara. Silakan coba lagi beberapa saat lagi."
          reference={error.digest}
        >
          <button type="button" onClick={reset} className="min-h-11 rounded-xl bg-navy px-5 text-sm font-semibold text-white hover:bg-navy-700">
            Coba lagi
          </button>
          {/* A full page load on purpose: client navigation may be what failed. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-5 text-sm font-semibold text-navy hover:bg-slate-50">
            Ke Beranda
          </a>
        </SystemErrorCard>
      </body>
    </html>
  );
}
