"use client";

import { ThemeProvider } from "next-themes";
import { TRPCReactProvider } from "@/trpc/client";
import { Toaster } from "@/ui/components/overlays";
import { PostHogProvider } from "./PostHogProvider";

export function ClientProviders({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem nonce={nonce}>
      <TRPCReactProvider>
        <PostHogProvider>
          {children}
          <Toaster />
        </PostHogProvider>
      </TRPCReactProvider>
    </ThemeProvider>
  );
}
