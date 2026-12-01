import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Accent, PageHero } from "@/components/sections/PageHero";
import { ServantCard } from "@/components/sections/ServantCard";
import { SERVANTS_BASE, SERVANT_PAGES } from "@/data/content";
import { groupCategory, type PublicServants } from "@/lib/church/servants-public";
import type { ServantCategory } from "@/types/church";

type ServantPage = { slug: string; category: ServantCategory; label: string; description: string; href: string };
const pages = SERVANT_PAGES as ServantPage[];

const empty = (
  <p data-testid="servants-empty" className="rounded-2xl border border-dashed border-navy/20 bg-white p-8 text-slate-600">
    Daftar pelayan jemaat untuk bagian ini belum diterbitkan. Silakan kembali beberapa saat lagi.
  </p>
);

/** Chips that jump between the groups; the current one is marked. */
function GroupNav({ current }: { current: string | null }) {
  return (
    <nav aria-label="Kelompok pelayan jemaat" className="container-site pt-2">
      <ul className="flex flex-wrap justify-center gap-2">
        {[{ slug: null, label: "Semua", href: SERVANTS_BASE }, ...pages].map((entry) => (
          <li key={entry.href}>
            <Link
              href={entry.href}
              aria-current={entry.slug === current ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
                entry.slug === current ? "border-navy bg-navy text-white" : "border-navy/20 text-navy hover:bg-navy-50"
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
        eyebrow={data.termYear ? `Pelayan Jemaat · Periode ${data.termYear}` : "Pelayan Jemaat"}
        title={<>Mereka yang <Accent>melayani</Accent> jemaat</>}
        description="Para pendeta, pemimpin, majelis, departemen, diakon, dan diakones GMAHK Rinegetan yang melayani jemaat dengan kasih."
      />
      <GroupNav current={null} />
      <section aria-label="Kelompok pelayan jemaat" className="container-site pb-16 pt-8 sm:pb-24">
        {data.entries.length === 0 ? empty : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((page) => (
              <li key={page.slug}>
                <Link href={page.href} className="card-surface group flex h-full min-h-11 flex-col gap-2 p-6">
                  <span className="font-mono text-[0.6875rem] uppercase tracking-[0.24em] text-slate-600">{count(page.category)} orang</span>
                  <span className="flex items-center gap-2 text-xl font-bold text-navy">
                    {page.label}
                    <ArrowRight className="h-4 w-4 text-sabbath-600 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm leading-relaxed text-slate-600">{page.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export function ServantsGroupPage({ page, data }: { page: ServantPage; data: PublicServants }) {
  const groups = groupCategory(data.entries, page.category);
  const named = page.category === "pimpinan" || page.category === "departemen";
  return (
    <>
      <PageHero
        eyebrow={data.termYear ? `Pelayan Jemaat · Periode ${data.termYear}` : "Pelayan Jemaat"}
        title={page.label}
        description={page.description}
      />
      <GroupNav current={page.slug} />
      <div className="container-site space-y-16 pb-16 pt-10 sm:pb-24">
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
      </div>
    </>
  );
}
