import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookMarked, BookOpen, CalendarDays, MapPin } from "lucide-react";
import { AdventistSymbol } from "@/components/identity/AdventistSymbol";
import { PageHero } from "./PageHero";

const SUGGESTIONS = [
  { href: "/kegiatan", label: "Kegiatan & Jadwal", hint: "Ibadah, jadwal pelayanan, dan agenda jemaat", icon: CalendarDays },
  { href: "/sekolah-sabat", label: "Sekolah Sabat", hint: "Pelajaran Sekolah Sabat minggu ini", icon: BookOpen },
  { href: "/pelajari-alkitab", label: "Pelajari Alkitab", hint: "Materi belajar Alkitab bertahap", icon: BookMarked },
  { href: "/kontak", label: "Kontak & Kunjungan", hint: "Alamat gereja, permohonan doa, dan kunjungan", icon: MapPin },
];

/** Light outline button for the navy hero (btn-secondary is navy-on-white). */
export const heroOutlineButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/30 px-7 py-3.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-white/10 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

interface ErrorPageProps {
  eyebrow: string;
  title: ReactNode;
  description: string;
  /** Hero buttons; defaults to a single "Ke Beranda". */
  actions?: ReactNode;
  /** Short reference for a reported error (Next.js digest), never the raw error message. */
  reference?: string;
  suggestions?: boolean;
}

/** Error and not-found pages inside the public site: same navy PageHero and chrome as every other page. */
export function ErrorPage({ eyebrow, title, description, actions, reference, suggestions = true }: ErrorPageProps) {
  return (
    <>
      <PageHero back={null} eyebrow={eyebrow} title={title} description={description}>
        {actions ?? <Link href="/" className="btn-sabbath min-h-11">Ke Beranda</Link>}
      </PageHero>
      {(suggestions || reference) && (
        <section aria-labelledby="error-suggestions" className="wrap pb-16 pt-8 sm:pb-24">
          {suggestions && (
            <>
              <h2 id="error-suggestions" className="eyebrow-c14">Mungkin Anda mencari</h2>
              <ul className="mt-3 grid border-t-2 border-navy sm:grid-cols-2 sm:gap-x-[5vw]">
                {SUGGESTIONS.map(({ href, label, hint, icon: Icon }) => (
                  <li key={href}>
                    <Link href={href} className="group flex min-h-11 items-start gap-4 border-b border-navy/15 py-5">
                      <Icon className="mt-0.5 h-6 w-6 shrink-0 text-[#87530b]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[1.125rem] font-bold tracking-[-0.02em] text-navy group-hover:underline group-hover:underline-offset-4">{label}</span>
                        <span className="mt-1 block text-sm leading-relaxed text-[#405569]">{hint}</span>
                      </span>
                      <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-navy transition-transform group-hover:translate-x-[3px] motion-reduce:transition-none" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {reference && <p className="mt-8 font-mono text-xs text-[#405569]">Kode laporan: {reference}</p>}
        </section>
      )}
    </>
  );
}

/**
 * Standalone card for errors outside the public chrome (Staff portal, sign-in pages, and the root
 * layout itself failing). Mirrors the sign-in page: logo, white card on slate.
 */
export function SystemErrorCard({ title, description, children, reference }: { title: string; description: string; children: ReactNode; reference?: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12">
      <section role="alert" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl shadow-slate-200/70 ring-1 ring-slate-200 sm:p-8">
        <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-navy">
          <AdventistSymbol className="h-9 w-9 shrink-0 text-navy" />
          GMAHK Rinegetan
        </p>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
        <div className="mt-7 flex flex-col gap-2 sm:flex-row">{children}</div>
        {reference && <p className="mt-6 font-mono text-xs text-slate-500">Kode laporan: {reference}</p>}
      </section>
    </main>
  );
}
