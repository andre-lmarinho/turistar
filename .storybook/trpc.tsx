import type { Decorator } from "@storybook/nextjs-vite";
import { type ReactNode, useState } from "react";

import {
  createFakeQueryClient,
  createFakeTRPCClient,
  FakeTRPCProvider,
  type TRPCHandlers,
} from "../tests/utils/trpcClient";

function StoryTRPCProvider({
  createHandlers,
  children,
}: {
  createHandlers: () => TRPCHandlers;
  children: ReactNode;
}) {
  const [queryClient] = useState(createFakeQueryClient);
  const [trpcClient] = useState(() => {
    const handlers = createHandlers();
    return createFakeTRPCClient(() => handlers);
  });
  return (
    <FakeTRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
      {children}
    </FakeTRPCProvider>
  );
}

/**
 * Answers tRPC calls from `parameters.trpc`.
 * A function there is called once per story with its args, for handlers that keep state.
 */
export const withTRPC: Decorator = (Story, { args, parameters }) => (
  <StoryTRPCProvider
    createHandlers={() =>
      typeof parameters.trpc === "function" ? parameters.trpc(args) : (parameters.trpc ?? {})
    }>
    <Story />
  </StoryTRPCProvider>
);
