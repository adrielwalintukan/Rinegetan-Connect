import type { Metadata } from "next";
import PelayananPage from "@/components/pages/PelayananPage";

export const metadata: Metadata = {
  alternates: { canonical: "/pelayanan" },
  title: "Pelayanan Jemaat",
  description:
    "Pelajaran Alkitab dan pelayanan digital GMAHK Rinegetan.",
  openGraph: {
    url: "/pelayanan",
    images: ["/opengraph-image"],
    title: "Pelayanan Jemaat | GMAHK Rinegetan",
    description: "Informasi bidang pelayanan dan keterlibatan jemaat di GMAHK Rinegetan.",
  },
};

export default function Page() {
  return <PelayananPage />;
}
