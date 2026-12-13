import { Hero } from "@/components/sections/Hero";
import { AnnouncementBanner } from "@/components/sections/AnnouncementBanner";
import { SabbathMarquee } from "@/components/sections/SabbathMarquee";
import { SabbathSection } from "@/components/sections/SabbathSection";
import { EventsSection } from "@/components/sections/EventsSection";
import { MediaSection } from "@/components/sections/MediaSection";
import { DigitalMinistrySection } from "@/components/sections/DigitalMinistrySection";
import { VisitCTA } from "@/components/sections/VisitCTA";
import { homeAgenda, homeAnnouncements } from "@/lib/worship/services";

/**
 * @param {{ announcements?: any[], events?: any[] | null, sectionMedia?: any, photos?: any[], worship?: any[], schedules?: any[] }} props
 */
export default function HomePage({ announcements = [], events = null, sectionMedia = null, photos = [], worship = [], schedules = [] }) {
    // A service is typed once in Jadwal Pelayanan and shows up here too.
    const items = homeAnnouncements(announcements ?? [], worship);
    return (
        <>
            <Hero sectionMedia={sectionMedia} />
            {items.length > 0 && <AnnouncementBanner announcements={items} />}
            <SabbathMarquee />
            <SabbathSection schedules={schedules} />
            <EventsSection events={homeAgenda(events, worship)} />
            <MediaSection photos={photos} />
            <DigitalMinistrySection sectionMedia={sectionMedia} />
            <VisitCTA sectionMedia={sectionMedia} />
        </>
    );
}
