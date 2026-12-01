"use client";

import Link from "next/link";
import { ErrorPage, heroOutlineButton } from "@/components/sections/ErrorPage";

export default function ReaderError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert">
      <ErrorPage
        eyebrow="Pelajari Alkitab"
        title="Materi belum dapat dimuat"
        description="Silakan coba lagi beberapa saat lagi."
        suggestions={false}
        actions={<>
          <button type="button" onClick={reset} className="btn-sabbath min-h-11">Coba lagi</button>
          <Link href="/pelajari-alkitab" className={heroOutlineButton}>Kembali ke daftar materi</Link>
        </>}
      />
    </div>
  );
}
