import { QueryClient } from "@tanstack/react-query";

import { getErrorCode } from "./errorCode";

const PERMANENT_ERRORS = ["BAD_REQUEST", "FORBIDDEN", "NOT_FOUND", "UNAUTHORIZED"];

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
      queries: {
        refetchOnWindowFocus: false,
        retry(failureCount, error) {
          return !PERMANENT_ERRORS.includes(getErrorCode(error) ?? "") && failureCount < 3;
        },
        staleTime: 1000,
      },
    },
  });
}
