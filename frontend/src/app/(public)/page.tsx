import type { Metadata } from "next";
import HomePage from "@/components/pages/HomePage";
import {
  getPublishedAnnouncements,
  getPublishedEvents,
  getPublicMediaAssets,
  getPublishedSchedules,
  getSiteSectionMedia,
  getUpcomingWorshipServices,
} from "@/lib/public/queries";

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  // Absolute title: the root template would turn this into "... | GMAHK Rinegetan".
  title: { absolute: "GMAHK Rinegetan — Gereja Advent Tondano, Minahasa" },
  description:
    "Selamat datang di GMAHK Jemaat Rinegetan, Minahasa. Tempat bertumbuh dalam iman, melayani, dan bersekutu dalam kasih Kristus.",
  openGraph: {
    url: "/",
    images: ["/opengraph-image"],
    title: "GMAHK Rinegetan — Gereja Advent Tondano, Minahasa",
    description: "Website resmi Gereja Masehi Advent Hari Ketujuh Jemaat Rinegetan, Minahasa.",
  },
};

export default async function Page() {
  const [announcements, events, sectionMedia, photos, worship, schedules] = await Promise.all([
    getPublishedAnnouncements(),
    getPublishedEvents(),
    getSiteSectionMedia(),
    getPublicMediaAssets(),
    getUpcomingWorshipServices(),
    getPublishedSchedules(),
  ]);

  return (
    <HomePage
      announcements={announcements}
      events={events}
      sectionMedia={sectionMedia}
      photos={photos}
      worship={worship}
      schedules={schedules}
    />
  );
}

