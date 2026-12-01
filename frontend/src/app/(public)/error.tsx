"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ErrorPage, heroOutlineButton } from "@/components/sections/ErrorPage";

// Errors on public pages keep the site header and footer; only the digest (never the message) is shown.
export default function PublicError({ error, reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert">
      <ErrorPage
        eyebrow="Terjadi kendala"
        title="Halaman belum dapat ditampilkan"
        description="Ada gangguan sementara saat memuat halaman ini. Data Anda tetap aman. Silakan coba lagi, atau buka halaman lain di bawah."
        reference={error.digest}
        actions={<>
          <button type="button" onClick={reset} className="btn-sabbath min-h-11">Coba lagi</button>
          <Link href="/" className={heroOutlineButton}>Ke Beranda</Link>
        </>}
      />
    </div>
  );
}
