import type { Metadata } from "next";
import KegiatanPage from "@/components/pages/KegiatanPage";
import { getPublishedEvents, getUpcomingWorshipServices } from "@/lib/public/queries";

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: "/kegiatan" },
  title: "Agenda & Kegiatan Jemaat",
  description:
    "Jadwal kegiatan jemaat GMAHK Rinegetan: ibadah Sabat, perkumpulan pemuda, pelayanan masyarakat, dan kelompok pendalaman Alkitab.",
  openGraph: {
    url: "/kegiatan",
    images: ["/opengraph-image"],
    title: "Agenda & Kegiatan Jemaat | GMAHK Rinegetan",
    description: "Temukan jadwal kegiatan dan persekutuan rohani di GMAHK Rinegetan.",
  },
};

export default async function Page() {
  const [events, worship] = await Promise.all([getPublishedEvents(), getUpcomingWorshipServices()]);
  return <KegiatanPage initialEvents={events} worshipServices={worship} />;
}
