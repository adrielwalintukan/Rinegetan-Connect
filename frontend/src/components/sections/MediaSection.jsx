import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { GalleryGrid } from "@/components/sections/GalleryGrid";

/** Latest published photos from the gallery; hidden until the church publishes some. */
export const MediaSection = ({ photos = [] }) => {
    if (photos.length === 0) return null;

    return (
        <section
            data-testid="media-section"
            aria-labelledby="media-heading"
            className="bg-background py-20 sm:py-28 lg:py-32"
        >
            <div className="mx-auto w-full max-w-[96rem] px-5 sm:px-8 lg:px-12">
                <div className="flex flex-wrap items-end justify-between gap-6">
                    <Reveal className="max-w-3xl">
                        <p className="label-eyebrow">Galeri Jemaat</p>
                        <h2
                            id="media-heading"
                            className="mt-5 text-4xl font-semibold leading-[1.05] tracking-tight text-navy sm:text-5xl lg:text-6xl"
                        >
                            Kebersamaan jemaat dalam{" "}
                            <span className="font-serif italic text-sabbath-600">gambar</span>
                        </h2>
                    </Reveal>
                    <Reveal delay={0.1}>
                        <Link
                            href="/media"
                            data-testid="media-view-all"
                            className="btn-secondary group"
                        >
                            Lihat Galeri
                            <ArrowUpRight
                                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                aria-hidden="true"
                            />
                        </Link>
                    </Reveal>
                </div>

                <GalleryGrid photos={photos.slice(0, 4)} />
            </div>
        </section>
    );
};
