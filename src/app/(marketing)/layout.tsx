import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isOfficialInstance } from "@/lib/env/officialInstance";
import { SITE_URL } from "@/lib/urls/siteUrl";
import { Footer } from "@/modules/marketing/components/Footer";
import { LegalArticle } from "@/modules/marketing/components/LegalArticle";
import { Navbar } from "@/modules/marketing/components/Navbar/Navbar";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Legal Documents · Turistar",
    template: "%s · Turistar",
  },
  description:
    "Full transparency about how Turistar protects your data and the agreements that govern the product experience.",
  applicationName: "Turistar",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  if (!isOfficialInstance()) notFound();

  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="outline-none">
        <LegalArticle>{children}</LegalArticle>
      </main>
      <Footer />
    </>
  );
}
