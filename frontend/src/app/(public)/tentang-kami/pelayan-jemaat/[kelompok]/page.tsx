import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServantsGroupPage } from "@/components/pages/ServantsPage";
import { SERVANT_PAGES } from "@/data/content";
import { getPublishedServants } from "@/lib/public/queries";
import type { PublicServants } from "@/lib/church/servants-public";
import type { ServantCategory } from "@/types/church";

type ServantPage = { slug: string; category: ServantCategory; label: string; description: string; href: string };
type Props = { params: Promise<{ kelompok: string }> };

export const revalidate = 60;
// Only the five known groups exist; anything else is a 404.
export const dynamicParams = false;

const pages = SERVANT_PAGES as ServantPage[];
export const generateStaticParams = () => pages.map((page) => ({ kelompok: page.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kelompok } = await params;
  const page = pages.find((entry) => entry.slug === kelompok);
  if (!page) return {};
  return {
    alternates: { canonical: page.href },
    title: `${page.label} | Pelayan Jemaat`,
    description: page.description,
    openGraph: { url: page.href, images: ["/opengraph-image"], title: `${page.label} | GMAHK Rinegetan`, description: page.description },
  };
}

export default async function Page({ params }: Props) {
  const { kelompok } = await params;
  const page = pages.find((entry) => entry.slug === kelompok);
  if (!page) notFound();
  return <ServantsGroupPage page={page} data={(await getPublishedServants()) as PublicServants} />;
}
