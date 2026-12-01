"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SystemErrorCard } from "@/components/sections/ErrorPage";

// Outside the public site (Staff portal, sign-in pages); public pages use app/(public)/error.tsx.
export default function ErrorBoundary({ error, reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <SystemErrorCard
      title="Halaman belum dapat ditampilkan"
      description="Terjadi kendala saat memuat halaman ini. Data Anda tetap aman. Silakan coba lagi; bila masih terjadi, hubungi Admin dan sebutkan kode laporan di bawah."
      reference={error.digest}
    >
      <button type="button" onClick={reset} className="min-h-11 rounded-xl bg-navy px-5 text-sm font-semibold text-white transition hover:bg-navy-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sabbath focus-visible:ring-offset-2">
        Coba lagi
      </button>
      <Link href="/" className="flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-5 text-sm font-semibold text-navy transition hover:bg-slate-50">
        Ke Beranda
      </Link>
    </SystemErrorCard>
  );
}
