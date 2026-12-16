import type { Metadata } from "next";
import { NotificationCentre } from "@/components/notifications/NotificationCentre";
import { PageHero, Accent } from "@/components/sections/PageHero";
import { centreCopy } from "@/lib/notifications/centre";

export const metadata: Metadata = {
  alternates: { canonical: "/notifikasi" },
  title: "Preferensi Notifikasi",
  description:
    "Pilih kabar jemaat yang ingin Anda terima lewat notifikasi. Tanpa akun, tanpa email, dan tanpa nomor telepon.",
  robots: { index: false, follow: true },
  openGraph: {
    url: "/notifikasi",
    images: ["/opengraph-image"],
    title: "Preferensi Notifikasi | GMAHK Rinegetan",
    description: "Atur kategori notifikasi jemaat GMAHK Rinegetan untuk perangkat Anda.",
  },
};

export default function Page() {
  return (
    <section className="pb-20 sm:pb-28">
      <PageHero eyebrow="Notifikasi" title={<>Kabar <Accent>jemaat.</Accent></>} description={centreCopy.intro} />
      <div className="wrap pt-6">
        <NotificationCentre />
      </div>
    </section>
  );
}
