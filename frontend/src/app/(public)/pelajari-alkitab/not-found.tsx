import Link from "next/link";
import { ErrorPage, heroOutlineButton } from "@/components/sections/ErrorPage";

export default function ReaderNotFound() {
  return (
    <ErrorPage
      eyebrow="Pelajari Alkitab"
      title="Materi tidak ditemukan"
      description="Materi belum tersedia atau sudah ditarik dari publik."
      actions={<>
        <Link href="/pelajari-alkitab" className="btn-sabbath min-h-11">Kembali ke daftar materi</Link>
        <Link href="/" className={heroOutlineButton}>Ke Beranda</Link>
      </>}
    />
  );
}
