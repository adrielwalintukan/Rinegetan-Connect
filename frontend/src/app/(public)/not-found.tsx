import Link from "next/link";
import { Accent } from "@/components/sections/PageHero";
import { ErrorPage, heroOutlineButton } from "@/components/sections/ErrorPage";

// notFound() thrown inside a public page renders here, already inside (public)/layout.tsx (header and footer),
// so this file must not add the shell again. URLs that match no route use app/not-found.tsx instead.
export default function PublicNotFound() {
  return (
    <ErrorPage
      eyebrow="Galat 404"
      title={<>Halaman <Accent>tidak ditemukan</Accent></>}
      description="Alamat yang Anda buka tidak ada, sudah dipindahkan, atau mungkin salah ketik. Silakan kembali ke Beranda atau pilih salah satu halaman di bawah."
      actions={<>
        <Link href="/" className="btn-sabbath min-h-11">Ke Beranda</Link>
        <Link href="/kegiatan" className={heroOutlineButton}>Lihat jadwal ibadah</Link>
      </>}
    />
  );
}
