import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { GalleryGrid } from "@/components/sections/GalleryGrid";

/** C14 "#galeri": the latest published photos; hidden until the church publishes some. */
export const MediaSection = ({ photos = [] }) => {
    if (photos.length === 0) return null;

    return (
        <section id="galeri" data-testid="media-section" aria-labelledby="media-heading" className="on-paper bg-[#fcfaf6] text-navy">
            <div className="wrap py-[60px] lg:py-[86px]">
                <Reveal>
                    <p className="eyebrow-c14">Galeri jemaat</p>
                    <h2 id="media-heading" className="title-c14 mb-[22px] mt-[15px] text-[clamp(2.25rem,8.9vw,4rem)]">
                        Di tengah <em>jemaat.</em>
                    </h2>
                </Reveal>
                <GalleryGrid photos={photos.slice(0, 3)} />
                <Link href="/media" data-testid="media-view-all" className="link-arrow mt-4">
                    Buka galeri
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
            </div>
        </section>
    );
};
