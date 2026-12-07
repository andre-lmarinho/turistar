import { Inter, Manrope } from "next/font/google";
import { headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { ClientProviders } from "@/app/providers";

import "@/ui/theme.css";
import "leaflet/dist/leaflet.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
});

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--font-manrope",
});

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${inter.variable} ${manrope.variable} bg-background text-foreground flex h-dvh flex-col font-sans antialiased`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute bg-primary text-primary-foreground hover:bg-primary-hover focus:px-3 focus:py-2 left-3 top-3 focus:z-100">
          {t("skipContent")}
        </a>
        <NextIntlClientProvider>
          <ClientProviders nonce={nonce}>{children}</ClientProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
