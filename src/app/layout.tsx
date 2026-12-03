import { headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { ClientProviders } from "@/app/providers";

import "@/ui/theme.css";
import "leaflet/dist/leaflet.css";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="bg-background text-foreground flex min-h-screen flex-col antialiased">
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
