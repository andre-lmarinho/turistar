import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import messages from "@/i18n/locales/en.json";
import type { AppRouter } from "@/trpc/server/routers/_app";

import {
  createFakeQueryClient,
  createFakeTRPCClient,
  FakeTRPCProvider,
  type TRPCHandlers,
} from "./trpcClient";

let handlers: TRPCHandlers = {};

export function mockTRPC(next: TRPCHandlers) {
  handlers = next;
}

export function resetTRPCMocks() {
  handlers = {};
}

const trpcClient = createFakeTRPCClient(() => handlers);

/** For tests that read or seed the query cache themselves. `trpc` builds the query keys. */
export function createTRPCWrapper() {
  const queryClient = createFakeQueryClient();
  const trpc = createTRPCOptionsProxy<AppRouter>({ client: trpcClient, queryClient });
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <FakeTRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
          {children}
        </FakeTRPCProvider>
      </NextIntlClientProvider>
    );
  }
  return { wrapper, queryClient, trpc };
}
