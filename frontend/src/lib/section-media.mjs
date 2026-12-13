const FIT = {
    contain: "object-contain",
    top: "object-cover object-top",
    bottom: "object-cover object-bottom",
};

/** Photo for a Banner & Halaman slot, falling back to the built-in image while the slot is empty. */
export function sectionImage(media, fallback, defaultFit = "object-cover object-center") {
    return {
        src: media?.image_url || fallback.src,
        alt: media?.alt_text || fallback.alt,
        fit: (media && FIT[media.object_position]) || defaultFit,
    };
}
