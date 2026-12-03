"use client";

import { ThemeProvider } from "next-themes";
import { PostHogProvider } from "@/lib/analytics/PostHogProvider";
import { Toaster } from "@/ui/components/toast/Toast";

import { TRPCProvider } from "./_trpc/trpc-provider";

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
