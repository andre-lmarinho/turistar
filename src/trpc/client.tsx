"use client";

import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import type { ReactNode } from "react";
import { useState } from "react";
import superjson from "superjson";

import { createQueryClient } from "./query-client";
import type { AppRouter } from "./server/routers/_app";

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

// The manager only hears changes. A page that opens without internet would send requests that fail.
if (typeof window !== "undefined") onlineManager.setOnline(navigator.onLine);

export function TRPCReactProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links: [httpBatchLink({ transformer: superjson, url: "/api/trpc" })],
    })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}
