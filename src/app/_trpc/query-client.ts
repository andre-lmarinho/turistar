import { MutationCache, QueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import type { Messages } from "next-intl";
import { toast } from "@/ui/components/overlays";

declare module "@tanstack/react-query" {
  interface Register {
    /** The toast text for a failed mutation, or `false` when the screen shows the failure. */
    mutationMeta: { errorMessage?: keyof Messages | false };
  }
}

export function createQueryClient() {
  return new QueryClient({
    mutationCache: new MutationCache({
      onError: (error, _variables, _result, mutation) => {
        const code = error instanceof TRPCClientError ? error.data?.code : undefined;
        if (code === "UNAUTHORIZED") {
          toast.error("sessionEnded");
          return;
        }
        // The screen explains these two.
        if (code === "CONFLICT" || code === "PRECONDITION_FAILED") return;
        const errorMessage = mutation.meta?.errorMessage;
        if (errorMessage !== false) toast.error(errorMessage);
      },
    }),
    defaultOptions: {
      mutations: { retry: false },
      queries: {
        refetchOnWindowFocus: false,
        retry(failureCount, error) {
          if (
            error instanceof TRPCClientError &&
            ["BAD_REQUEST", "FORBIDDEN", "UNAUTHORIZED"].includes(error.data?.code)
          ) {
            return false;
          }
          return failureCount < 3;
        },
        staleTime: 1000,
      },
    },
  });
}
