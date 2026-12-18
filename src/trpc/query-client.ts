import { QueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";

export function createQueryClient() {
  return new QueryClient({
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
