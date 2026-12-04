import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, MapPin } from "lucide-react";
import { PageHero } from "@/components/sections/PageHero";
import { FlyerImage } from "@/components/sections/FlyerImage";
import { getPublishedEventBySlug } from "@/lib/public/queries";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

// Metadata and the page ask for the same event; one query per request.
const loadEvent = cache((slug: string) => getPublishedEventBySlug(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = await loadEvent(slug);
  if (!event) notFound();
  const path = `/kegiatan/${event.slug}`;
  return {
    title: event.title,
    description: event.summary || undefined,
    alternates: { canonical: path },
    openGraph: {
      url: path,
      images: [event.image_url || "/opengraph-image"],
      title: `${event.title} | GMAHK Rinegetan`,
      description: event.summary || undefined,
    },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { slug } = await params;
  const event = await loadEvent(slug);
  if (!event) notFound();

  const facts = [
    { icon: CalendarDays, label: "Tanggal", value: event.date },
    { icon: Clock, label: "Waktu", value: event.time },
    { icon: MapPin, label: "Tempat", value: event.location },
  ].filter((fact) => fact.value);

  return (
    <article data-testid="event-detail" className="pb-20 sm:pb-28">
      <PageHero eyebrow={event.category || "Kegiatan"} title={event.title} description={event.summary || undefined} />
      <div className="mx-auto grid w-full max-w-[96rem] gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-14 lg:px-12">
        {event.image_url && (
          <div className="lg:col-span-5">
            <FlyerImage src={event.image_url} alt={`Flyer ${event.title}`} zoomable aspect="aspect-[4/5]" className="rounded-2xl shadow-sm" />
            <p className="mt-2 text-xs text-slate-500">Ketuk gambar untuk memperbesar.</p>
          </div>
        )}
        <div className={`min-w-0 break-words [overflow-wrap:anywhere] ${event.image_url ? "lg:col-span-7" : "lg:col-span-8"}`}>
          <dl className="grid gap-4 rounded-2xl border border-navy/10 bg-white p-5 sm:grid-cols-3 sm:p-6">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label}>
                <dt className="flex items-center gap-2 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.18em] text-sabbath-700">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </dt>
                <dd className="mt-1.5 text-sm font-semibold text-navy">{value}</dd>
              </div>
            ))}
          </dl>
          {event.body && <div className="mt-8 whitespace-pre-line text-base leading-relaxed text-slate-700 sm:text-lg">{event.body}</div>}
          <Link
            href="/kegiatan"
            className="mt-10 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-navy underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Semua kegiatan
          </Link>
        </div>
      </div>
    </article>
  );
}
