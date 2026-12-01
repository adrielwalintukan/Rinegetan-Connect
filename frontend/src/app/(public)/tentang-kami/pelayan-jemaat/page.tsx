import type { Metadata } from "next";
import { ServantsIndexPage } from "@/components/pages/ServantsPage";
import { SERVANTS_BASE } from "@/data/content";
import { getPublishedServants } from "@/lib/public/queries";
import type { PublicServants } from "@/lib/church/servants-public";

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: SERVANTS_BASE },
  title: "Pelayan Jemaat",
  description: "Pendeta, pimpinan, majelis, departemen, diakon, dan diakones GMAHK Rinegetan yang melayani jemaat.",
  openGraph: {
    url: SERVANTS_BASE,
    images: ["/opengraph-image"],
    title: "Pelayan Jemaat | GMAHK Rinegetan",
    description: "Para pelayan jemaat GMAHK Rinegetan.",
  },
};

export default async function Page() {
  return <ServantsIndexPage data={(await getPublishedServants()) as PublicServants} />;
}
