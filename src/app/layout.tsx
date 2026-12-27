import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import { headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { ClientProviders } from "@/app/providers";
import { NONCE_HEADER } from "@/lib/security/securityHeaders";
import { SITE_URL } from "@/lib/urls/siteUrl";

import "@/ui/theme.css";
import "leaflet/dist/leaflet.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Turistar",
  icons: "/favicon.ico",
  authors: [{ name: "André Marinho", url: "https://andremarinho.me" }],
  creator: "André Marinho",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations();
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${inter.variable} ${manrope.variable} bg-background text-foreground flex h-dvh flex-col font-sans antialiased`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed bg-primary text-primary-foreground rounded-md hover:bg-primary-hover focus:px-3 focus:py-2 inset-s-3 top-3 focus:z-110">
          {t("skipContent")}
        </a>
        <NextIntlClientProvider>
          <ClientProviders nonce={nonce}>{children}</ClientProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
