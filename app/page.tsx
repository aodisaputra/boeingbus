import type { Metadata } from "next";
import LandingPage from "@/components/landing/LandingPage";
import { LANDING_FAQS } from "@/data/landing";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BoeingBus — Tiket Bus Antarkota Online",
    template: "%s | BoeingBus",
  },
  description:
    "Pesan tiket bus antarkota BoeingBus secara online. Cari jadwal, isi data penumpang, dan terima tiket digital setelah pemesanan dikonfirmasi. Duta Maharitas tersedia untuk sewa bus.",
  keywords: [
    "tiket bus antarkota",
    "BoeingBus",
    "bus Balikpapan Samarinda",
    "pesan tiket bus online",
    "tiket bus digital",
    "sewa bus Balikpapan",
    "sewa bus Maharitas",
    "Duta Maharitas",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "/",
    siteName: "BoeingBus",
    title: "BoeingBus — Tiket Bus Antarkota Online",
    description:
      "Cari jadwal bus antarkota, pesan tiket, dan terima tiket digital setelah pemesanan dikonfirmasi. Duta Maharitas tersedia untuk sewa bus.",
    images: [
      {
        url: "/assets/images/bb_unit.jpeg",
        width: 1280,
        height: 960,
        alt: "Armada BoeingBus E-Boeing",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "BoeingBus — Tiket Bus Antarkota Online",
    description:
      "Cari jadwal bus antarkota, pesan tiket, dan terima tiket digital setelah pemesanan dikonfirmasi. Duta Maharitas tersedia untuk sewa bus.",
    images: ["/assets/images/bb_unit.jpeg"],
  },
  robots: { index: true, follow: true },
};

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TravelAgency",
        "@id": `${siteUrl}/#organization`,
        name: "BoeingBus",
        legalName: "PT. Boeing Transport Nusantara",
        url: siteUrl,
        image: `${siteUrl}/assets/images/bb_unit.jpeg`,
        description:
          "Layanan pemesanan tiket bus antarkota dengan armada modern dan tiket digital setelah pemesanan dikonfirmasi.",
        telephone: "+62-811-5932-300",
        address: {
          "@type": "PostalAddress",
          streetAddress:
            "10 Jl. Soekarno Hatta, Gn. Samarinda, Kec. Balikpapan Utara",
          addressLocality: "Balikpapan",
          addressRegion: "Kalimantan Timur",
          addressCountry: "ID",
        },
        sameAs: [
          "https://www.instagram.com/boeingbus_balikpapan_samarinda",
        ],
        areaServed: "Indonesia",
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: "BoeingBus",
        inLanguage: "id-ID",
        publisher: { "@id": `${siteUrl}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/jadwal?from={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Service",
        "@id": `${siteUrl}/#maharitas-rental`,
        name: "Sewa Armada Duta Maharitas",
        serviceType: "Sewa bus dan armada rombongan",
        description:
          "Duta Maharitas menyediakan armada untuk kebutuhan sewa bus, perjalanan rombongan, perusahaan, dan acara.",
        provider: {
          "@type": "Organization",
          name: "Duta Maharitas",
        },
        areaServed: "Indonesia",
        url: `${siteUrl}/#maharitas`,
      },
      {
        "@type": "FAQPage",
        "@id": `${siteUrl}/#faq`,
        mainEntity: LANDING_FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingPage />
    </>
  );
}
