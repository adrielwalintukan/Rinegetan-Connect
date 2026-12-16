import Link from "next/link";
import { ArrowRight, BookOpen, Compass, HandHelping, HeartHandshake, LayoutGrid, Users, type LucideIcon } from "lucide-react";
import { Accent, PageHero } from "@/components/sections/PageHero";
import { ServantCard } from "@/components/sections/ServantCard";
import { ServantSearch } from "@/components/sections/ServantSearch";
import { SERVANTS_BASE, SERVANT_PAGES } from "@/data/content";
import { groupCategory, type PublicServants } from "@/lib/church/servants-public";
import type { ServantCategory } from "@/types/church";

type ServantPage = { slug: string; category: ServantCategory; label: string; description: string; href: string };
const pages = SERVANT_PAGES as ServantPage[];
const ICONS: Record<string, LucideIcon> = { pendeta: BookOpen, "pimpinan-jemaat": Compass, "majelis-jemaat": Users, departemen: LayoutGrid, diakon: HandHelping, diakones: HeartHandshake };

const empty = (
  <p data-testid="servants-empty" className="border-y border-navy/15 py-8 text-[#405569]">
    Daftar pelayan jemaat untuk bagian ini belum diterbitkan. Silakan kembali beberapa saat lagi.
  </p>
);

/** C14 group switcher: one scrollable row of pills; the current group is marked. */
function GroupNav({ current }: { current: string | null }) {
  return (
    <nav aria-label="Kelompok pelayan jemaat" className="wrap pt-6">
      <ul className="-mx-[var(--wrap-pad)] flex gap-2 overflow-x-auto px-[var(--wrap-pad)] pb-1 [scrollbar-width:none] lg:flex-wrap">
        {[{ slug: null, label: "Semua", href: SERVANTS_BASE }, ...pages].map((entry) => (
          <li key={entry.href} className="shrink-0">
            <Link
              href={entry.href}
              aria-current={entry.slug === current ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
                entry.slug === current ? "border-navy bg-navy text-white" : "border-navy/20 text-navy hover:bg-[#efece4]"
              }`}
            >
              {entry.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function ServantsIndexPage({ data }: { data: PublicServants }) {
  const count = (category: ServantCategory) => new Set(data.entries.filter((entry) => entry.category === category).map((entry) => `${entry.name}|${entry.honorific}`)).size;
  return (
    <>
      <PageHero
        back={{ href: "/tentang-kami", label: "Tentang Kami" }}
        eyebrow={data.termYear ? `Pelayan Jemaat · Periode ${data.termYear}` : "Pelayan Jemaat"}
        title={<>Mereka yang <Accent>melayani</Accent> jemaat</>}
        description="Para pendeta, pemimpin, majelis, departemen, diakon, dan diakones GMAHK Rinegetan yang melayani jemaat dengan kasih."
      />
      <section aria-label="Kelompok pelayan jemaat" className="wrap pb-16 pt-8 sm:pb-24">
        {data.entries.length === 0 ? empty : (
          <>
            <ServantSearch entries={data.entries} />
            <ul>
              {pages.map((page) => {
                const Icon = ICONS[page.slug] ?? Users;
                return (
                  <li key={page.slug}>
                    <Link href={page.href} className="group flex min-h-11 items-center gap-4 border-t border-navy/15 py-5 last:border-b">
                      <Icon className="h-6 w-6 shrink-0 self-start text-[#87530b]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[1.1875rem] font-bold tracking-[-0.03em] text-navy group-hover:underline group-hover:underline-offset-4">{page.label}</span>
                        <span className="mt-1 block text-sm leading-relaxed text-[#405569]">{page.description}</span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-[#405569]">{count(page.category)} orang</span>
                      <ArrowRight className="h-5 w-5 shrink-0 text-navy transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

export function ServantsGroupPage({ page, data }: { page: ServantPage; data: PublicServants }) {
  const groups = groupCategory(data.entries, page.category);
  const named = page.category === "pimpinan" || page.category === "departemen";
  const next = pages[(pages.findIndex((entry) => entry.slug === page.slug) + 1) % pages.length];
  return (
    <>
      <PageHero
        back={{ href: "/tentang-kami/pelayan-jemaat", label: "Pelayan Jemaat" }}
        eyebrow={data.termYear ? `Pelayan Jemaat · Periode ${data.termYear}` : "Pelayan Jemaat"}
        title={page.label}
        description={page.description}
      />
      <GroupNav current={page.slug} />
      <div className="wrap space-y-14 pb-16 pt-8 sm:pb-24">
        {groups.length > 0 && <ServantSearch entries={data.entries.filter((entry) => entry.category === page.category)} />}
        {groups.length === 0 ? empty : groups.map((group) => (
          <section key={group.unit} aria-labelledby={named ? `unit-${group.unit}` : undefined}>
            {named && (
              <div className="mb-8 text-center">
                <h2 id={`unit-${group.unit}`} className="text-xl font-bold uppercase tracking-[0.18em] text-navy sm:text-2xl">{group.unit}</h2>
                <span aria-hidden="true" className="mx-auto mt-3 block h-0.5 w-12 rounded-full bg-sabbath-500" />
              </div>
            )}
            {/* Centred rows like the UNKLAB faculty pages: a short last row stays in the middle. */}
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-10">
              {group.people.map((entry) => <ServantCard key={entry.id} entry={entry} />)}
            </ul>
          </section>
        ))}
        <Link href={next.href} className="group flex min-h-11 items-center justify-between gap-4 border-t-2 border-navy pt-5">
          <span>
            <span className="block text-sm text-[#405569]">Kelompok berikutnya</span>
            <span className="block text-xl font-bold tracking-[-0.03em] text-navy">{next.label}</span>
          </span>
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-[3px]" aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}
