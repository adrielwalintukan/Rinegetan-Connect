import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { Accent } from "@/components/sections/PageHero";
import { ErrorPage, heroOutlineButton } from "@/components/sections/ErrorPage";

export const metadata: Metadata = { title: "Halaman tidak ditemukan", robots: { index: false } };

// URLs that match no route render outside (public)/layout.tsx, so the site header and footer are added here.
// notFound() inside a public page uses app/(public)/not-found.tsx, which must not repeat them.
export default function NotFound() {
  return (
    <PageShell>
      <ErrorPage
        eyebrow="Galat 404"
        title={<>Halaman <Accent>tidak ditemukan</Accent></>}
        description="Alamat yang Anda buka tidak ada, sudah dipindahkan, atau mungkin salah ketik. Silakan kembali ke Beranda atau pilih salah satu halaman di bawah."
        actions={<>
          <Link href="/" className="btn-sabbath min-h-11">Ke Beranda</Link>
          <Link href="/kegiatan" className={heroOutlineButton}>Lihat jadwal ibadah</Link>
        </>}
      />
    </PageShell>
  );
}
