// One pair of observers per page, shared by every revealed block (no observer per component).
// Entering adds .arriving (a CSS entrance); leaving by more than 48 px removes it, so the block animates again on the
// next entry from either direction, and a small scroll back and forth at the viewport edge does not restart it.
let incoming;
let outgoing;

/** @param {Element | null} element @returns {(() => void) | undefined} cleanup */
export function arrive(element) {
    if (!element || typeof IntersectionObserver === "undefined") return undefined;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    incoming ??= new IntersectionObserver((entries) => {
        for (const entry of entries) if (entry.isIntersecting && !reduced.matches) entry.target.classList.add("arriving");
    });
    outgoing ??= new IntersectionObserver(
        (entries) => {
            for (const entry of entries) if (!entry.isIntersecting) entry.target.classList.remove("arriving");
        },
        { rootMargin: "48px 0px" }
    );
    incoming.observe(element);
    outgoing.observe(element);
    return () => {
        incoming.unobserve(element);
        outgoing.unobserve(element);
    };
}
