import type { Decorator } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import { type ReactNode, useState } from "react";

import { TRPCProvider } from "../src/trpc/client";
import type { AppRouter } from "../src/trpc/server/routers/_app";

// Keyed by procedure path, such as "viewer.members.get". A handler that throws fails the call.
// biome-ignore lint/suspicious/noExplicitAny: each story types the inputs it reads.
type Handlers = Record<string, (input: any) => unknown>;

function createStoryClient(handlers: Handlers) {
  const link: TRPCLink<AppRouter> =
    () =>
    ({ op }) =>
      observable((observer) => {
        Promise.resolve()
          .then(() => {
            const handler = handlers[op.path];
            if (!handler) throw new Error(`No Storybook tRPC handler for ${op.path}`);
            return handler(op.input);
          })
          .then(
            (data) => {
              observer.next({ result: { type: "data", data } });
              observer.complete();
            },
            (error: unknown) => observer.error(TRPCClientError.from(error as Error))
          );
      });
  return createTRPCClient<AppRouter>({ links: [link] });
}

function StoryTRPCProvider({ handlers, children }: { handlers: () => Handlers; children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  );
  const [trpcClient] = useState(() => createStoryClient(handlers()));
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}

/**
 * Answers tRPC calls from `parameters.trpc`, so a story never reaches the API.
 * A function there is called once per story with its args, for handlers that keep state.
 * A call without a handler fails, as it would offline.
 */
export const withTRPC: Decorator = (Story, { args, parameters }) => (
  <StoryTRPCProvider
    handlers={() =>
      typeof parameters.trpc === "function" ? parameters.trpc(args) : (parameters.trpc ?? {})
    }>
    <Story />
  </StoryTRPCProvider>
);
