import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { Accent } from "@/components/sections/PageHero";
import { ErrorPage, heroOutlineButton } from "@/components/sections/ErrorPage";

export const metadata: Metadata = { title: "Halaman tidak ditemukan", robots: { index: false } };

// Any unknown URL lands here; the public header and footer stay so visitors can keep browsing.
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
