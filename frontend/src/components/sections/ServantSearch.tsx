"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { SERVANT_PAGES } from "@/data/content";
import { displayName, searchServants, type PublicServant } from "@/lib/church/servants-public";

const groupOf = (category: string) => (SERVANT_PAGES as { category: string; label: string; href: string }[]).find((page) => page.category === category);

/** Wraps each query word found in the text in <mark>. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = query.trim().split(/\s+/).filter(Boolean).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (words.length === 0) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.join("|")})`, "gi"));
  return <>{parts.map((part, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-[#f5ebd4] px-0.5 text-inherit">{part}</mark> : part))}</>;
}

/** C14 search over published servants: matching people appear as rows that open their group. */
export function ServantSearch({ entries }: { entries: PublicServant[] }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const results = searchServants(entries, query);
  return (
    <div className="mb-6">
      <label htmlFor={id} className="sr-only">Cari nama atau jabatan</label>
      <div className="flex min-h-[54px] items-center gap-3 rounded-[10px] border border-navy/20 bg-white px-4 focus-within:border-navy">
        <Search className="h-5 w-5 shrink-0 text-[#405569]" aria-hidden="true" />
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama atau jabatan"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-base text-navy placeholder:text-[#5b6d80] focus:outline-none"
        />
      </div>
      {query.trim() && (
        <div aria-live="polite" className="mt-3">
          <p className="text-sm text-[#405569]">{results.length > 0 ? `${results.length} hasil` : "Tidak ada pelayan yang cocok."}</p>
          {results.length > 0 && (
            <ul className="mt-2">
              {results.map((entry) => {
                const group = groupOf(entry.category);
                return (
                  <li key={entry.id}>
                    <Link href={group?.href ?? "/tentang-kami/pelayan-jemaat"} className="row-c14">
                      <span className="min-w-0">
                        <span className="block font-bold"><Highlight text={displayName(entry)} query={query} /></span>
                        <span className="block text-sm font-normal text-[#405569]">
                          <Highlight text={[entry.role, entry.unit].filter(Boolean).join(" · ")} query={query} />
                          {group && ` — ${group.label}`}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
