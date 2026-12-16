import { MutationCache, QueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { toast } from "@/ui/components/overlays";

export function createQueryClient() {
  return new QueryClient({
    mutationCache: new MutationCache({
      onError: (error) => {
        // The form explains these errors, so a generic toast would contradict it.
        if (error instanceof TRPCClientError && (error.data?.reason || error.data?.code === "CONFLICT"))
          return;
        toast.error();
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
