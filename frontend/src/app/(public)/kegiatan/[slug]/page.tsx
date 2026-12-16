import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarDays, CalendarPlus, Clock, MapPin } from "lucide-react";
import { ShareButton } from "@/components/sections/ShareButton";
import { eventIcs } from "@/lib/calendar-file";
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

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://gmahkrinegetan.web.id";
  const ics = event.starts_at ? eventIcs(event, `${siteUrl}/kegiatan/${event.slug}`) : null;

  return (
    <article data-testid="event-detail" className="pb-20 sm:pb-28">
      <PageHero back={{ href: "/kegiatan", label: "Kegiatan" }} eyebrow={event.category || "Kegiatan"} title={event.title} description={event.summary || undefined} />
      {/* Facts and actions come before the poster on phones; from 830px the poster sits on the left. */}
      <div className={`wrap grid gap-8 pt-8 sm:pt-10 ${event.image_url ? "min-[830px]:grid-cols-[.95fr_1.05fr] min-[830px]:gap-12" : ""}`}>
        <div className="min-w-0 max-w-prose [overflow-wrap:anywhere]">
          <dl className="space-y-3">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <dt className="pt-0.5">
                  <Icon className="h-5 w-5 text-[#87530b]" aria-hidden="true" />
                  <span className="sr-only">{label}</span>
                </dt>
                <dd className="font-bold text-navy">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            {ics && (
              <a
                href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`}
                download={`${event.slug}.ics`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-white hover:bg-navy-700"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                Kalender
              </a>
            )}
            <ShareButton title={event.title} />
          </div>
          {event.body && <div className="mt-8 whitespace-pre-line text-lg leading-[1.7] text-navy">{event.body}</div>}
          <div className="mt-8 border-t border-navy/15 pt-5">
            <Link href="/kontak" className="link-arrow">
              Hubungi jemaat <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/kegiatan" className="link-arrow ml-6">
              Semua kegiatan <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        {event.image_url && (
          <div className="min-[830px]:order-first">
            <FlyerImage src={event.image_url} alt={`Flyer ${event.title}`} zoomable aspect="aspect-[4/5]" className="rounded-[10px]" />
            <p className="mt-2 text-center text-sm text-[#405569]">Ketuk poster untuk memperbesar.</p>
          </div>
        )}
      </div>
    </article>
  );
}
