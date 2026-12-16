import type { Metadata } from "next";
import { homeHighlights } from "@/lib/public/announcements.mjs";
import HomePage from "@/components/pages/HomePage";
import {
  getAnnouncementFeed,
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
  const agenda = getPublishedEvents();
  const services = getUpcomingWorshipServices();
  const [announcements, events, sectionMedia, photos, worship, schedules] = await Promise.all([
    getAnnouncementFeed(agenda, services),
    agenda,
    getSiteSectionMedia(),
    getPublicMediaAssets(),
    services,
    getPublishedSchedules(),
  ]);

  return (
    <HomePage
      announcements={homeHighlights(announcements)}
      events={events}
      sectionMedia={sectionMedia}
      photos={photos}
      worship={worship}
      schedules={schedules}
    />
  );
}

