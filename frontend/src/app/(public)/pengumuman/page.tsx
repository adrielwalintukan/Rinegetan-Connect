import { PageHero, Accent } from "@/components/sections/PageHero";
import { getAnnouncementFeed } from "@/lib/public/queries";
import { AnnouncementGrid } from "./AnnouncementGrid";

export const revalidate = 60;
export const metadata = {
  title: "Pengumuman Jemaat",
  description: "Kegiatan, jadwal ibadah dan kabar terbaru dari GMAHK Rinegetan.",
  alternates: { canonical: "/pengumuman" },
  openGraph: { url: "/pengumuman", title: "Pengumuman Jemaat | GMAHK Rinegetan", images: ["/opengraph-image"] },
};

export default async function Page() {
  return (
    <>
      <PageHero eyebrow="Warta jemaat" title={<>Pengumuman <Accent>jemaat.</Accent></>} />
      <AnnouncementGrid items={await getAnnouncementFeed()} />
    </>
  );
}
