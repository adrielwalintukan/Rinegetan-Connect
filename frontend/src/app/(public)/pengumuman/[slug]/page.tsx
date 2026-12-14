import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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

  return (
    <article className="pb-24 [overflow-wrap:anywhere]">
      <PageHero eyebrow="Pengumuman Jemaat" title={note.title} description={note.summary} />
      <div className="container-site flex flex-col gap-8 lg:flex-row">
        {note.image_url && (
          <div className="w-full max-w-md">
            <FlyerImage src={note.image_url} alt={note.image_alt || note.title} zoomable aspect="aspect-[4/5]" className="rounded-2xl" />
          </div>
        )}
        <div className="min-w-0 max-w-prose">
          <p className="font-mono text-xs uppercase tracking-widest text-sabbath-700">
            {new Date(note.published_at).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Makassar" })}
          </p>
          {note.body.split(/\r?\n\s*\r?\n/).map((paragraph: string, i: number) => (
            <p key={i} className="mt-5 whitespace-pre-line text-lg leading-relaxed text-slate-700">{paragraph}</p>
          ))}
          <Link href="/pengumuman" className="mt-10 inline-flex items-center gap-2 font-semibold text-navy hover:underline">
            <ArrowLeft size={16} /> Semua pengumuman
          </Link>
        </div>
      </div>
    </article>
  );
}
