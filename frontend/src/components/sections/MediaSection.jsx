/* eslint-disable @next/next/no-img-element -- photos come from the private-bucket proxy, not next/image. */
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { getMediaPublicUrl } from "@/lib/media/url.mjs";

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

                <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                    {photos.slice(0, 4).map((photo, i) => (
                        <li key={photo.id}>
                            <Reveal delay={0.06 * i} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-navy-100">
                                <img
                                    src={getMediaPublicUrl(photo.storage_path)}
                                    alt={photo.alt_text}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                                />
                                {photo.caption && (
                                    <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-900/90 to-transparent p-3 text-xs text-white/90">
                                        {photo.caption}
                                    </p>
                                )}
                            </Reveal>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
};
