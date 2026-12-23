import { TRPCClientError } from "@trpc/client";

/** The code of a failed call, such as "CONFLICT". Undefined when the call never got an answer. */
export function getErrorCode(error: unknown): string | undefined {
  return error instanceof TRPCClientError ? error.data?.code : undefined;
}
