import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ArrowRight, Newspaper } from "lucide-react";
import { ShareButton } from "@/components/sections/ShareButton";
import { PageHero } from "@/components/sections/PageHero";
import { FlyerImage } from "@/components/sections/FlyerImage";
import { getActiveAnnouncementBySlug } from "@/lib/public/queries";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

// Metadata and the page ask for the same note; one query per request.
const loadNote = cache((slug: string) => getActiveAnnouncementBySlug(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const note = await loadNote(slug);
  if (!note) notFound();
  const path = `/pengumuman/${note.slug}`;
  return {
    title: note.title,
    description: note.summary || undefined,
    alternates: { canonical: path },
    openGraph: {
      url: path,
      images: [note.image_url || "/opengraph-image"],
      title: `${note.title} | GMAHK Rinegetan`,
      description: note.summary || undefined,
    },
  };
}

export default async function AnnouncementDetailPage({ params }: Props) {
  const { slug } = await params;
  const note = await loadNote(slug);
  if (!note) notFound();

  const published = new Date(note.published_at).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Makassar" });
  return (
    <article className="pb-20 [overflow-wrap:anywhere] sm:pb-24">
      <PageHero back={{ href: "/pengumuman", label: "Pengumuman" }} eyebrow="Pengumuman Jemaat" title={note.title} description={note.summary} />
      <div className={`wrap grid gap-8 pt-8 sm:pt-10 ${note.image_url ? "min-[830px]:grid-cols-[.95fr_1.05fr] min-[830px]:gap-12" : ""}`}>
        <div className="min-w-0 max-w-prose">
          <p className="flex items-center gap-3 font-bold text-navy">
            <Newspaper className="h-5 w-5 text-[#87530b]" aria-hidden="true" />
            Terbit {published}
          </p>
          <div className="mt-5"><ShareButton title={note.title} /></div>
          {note.body.split(/\r?\n\s*\r?\n/).map((paragraph: string, i: number) => (
            <p key={i} className="mt-5 whitespace-pre-line text-lg leading-[1.7] text-navy">{paragraph}</p>
          ))}
          <div className="mt-8 border-t border-navy/15 pt-5">
            <Link href="/kontak" className="link-arrow">
              Hubungi jemaat <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/pengumuman" className="link-arrow ml-6">
              Semua pengumuman <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        {note.image_url && (
          <div className="w-full max-w-md min-[830px]:order-first">
            <FlyerImage src={note.image_url} alt={note.image_alt || note.title} zoomable aspect="aspect-[4/5]" className="rounded-[10px]" />
          </div>
        )}
      </div>
    </article>
  );
}
