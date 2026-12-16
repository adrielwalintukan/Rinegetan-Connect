import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";

const HOME = { href: "/", label: "Beranda" };

// C14 page header shared by the inner public pages: flat navy under the solid header, a way back to the parent page,
// a mono overline and the page's only h1 with one serif italic accent.
/**
 * @param {{ eyebrow: string, title: import("react").ReactNode, description?: import("react").ReactNode, titleId?: string,
 *   back?: { href: string, label: string } | { href: string, label: string }[] | null, children?: import("react").ReactNode }} props
 *   back defaults to Beranda; an array renders a "Jejak halaman" breadcrumb; null hides it
 */
export const PageHero = ({ eyebrow, title, description, titleId, back = HOME, children }) => (
    <header className="on-navy relative isolate overflow-x-clip bg-[#081f37] text-white">
        <Reveal className="wrap pb-9 pt-8 sm:pb-10 lg:pt-5">
            {Array.isArray(back) ? (
                <nav aria-label="Jejak halaman" className="mb-4 flex flex-wrap items-center gap-x-2 text-sm font-[650] text-[#e6ecf4]">
                    {back.map((crumb, i) => (
                        <span key={crumb.href} className="inline-flex items-center gap-2">
                            {i > 0 && <span aria-hidden="true" className="text-white/40">/</span>}
                            <Link href={crumb.href} prefetch={false} className="inline-flex min-h-11 min-w-11 items-center underline-offset-4 transition-colors hover:text-sabbath-400 hover:underline">
                                {crumb.label}
                            </Link>
                        </span>
                    ))}
                </nav>
            ) : back && (
                <Link
                    href={back.href}
                    prefetch={false}
                    data-testid="page-hero-back"
                    className="group mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-[650] text-[#e6ecf4] transition-colors hover:text-sabbath-400"
                >
                    <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                    {back.label}
                </Link>
            )}
            <p className="eyebrow-c14">{eyebrow}</p>
            <h1 id={titleId} className="title-c14 mt-3.5 max-w-[23ch] break-words text-[clamp(2.125rem,9.4vw,3.75rem)]">
                {title}
            </h1>
            {description && <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-[#d7e1eb] sm:text-lg">{description}</p>}
            {children && <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>}
        </Reveal>
    </header>
);

// Accent words inside a PageHero title (amber on navy).
export const Accent = ({ children }) => <em>{children}</em>;
