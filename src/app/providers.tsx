"use client";

import { ThemeProvider } from "next-themes";
import { PostHogProvider } from "@/lib/analytics/PostHogProvider";
import { TRPCProvider } from "@/trpc/client";
import { Toaster } from "@/ui/components/overlays";

export function ClientProviders({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem nonce={nonce}>
      <TRPCProvider>
        <PostHogProvider>
          {children}
          <Toaster />
        </PostHogProvider>
      </TRPCProvider>
    </ThemeProvider>
  );
}
