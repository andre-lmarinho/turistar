import type { FetchHandlerRequestOptions } from "@trpc/server/adapters/fetch";
import { getHTTPStatusCodeFromError } from "@trpc/server/http";
import { ApplicationError } from "@/lib/errors";

import type { appRouter } from "./routers/_app";

type OnErrorOptions = Parameters<NonNullable<FetchHandlerRequestOptions<typeof appRouter>["onError"]>>[0];

/** tRPC repeats the parser's message here. For malformed JSON it quotes what the caller sent. */
function isInvalidInput({ cause, code, message }: OnErrorOptions["error"]): boolean {
  return code === "BAD_REQUEST" && message === cause?.message && !(cause instanceof ApplicationError);
}

/** tRPC wraps thrown errors, so the root cause can be several levels deep. */
function listCauses(error: Error) {
  const causes: Pick<Error, "message" | "stack">[] = [];
  let cause = error.cause;
  for (let depth = 0; cause instanceof Error && depth < 5; depth++) {
    // tRPC copies the stack of the error it wraps. Other properties can hold request data.
    if (cause.stack !== error.stack) causes.push({ message: cause.message, stack: cause.stack });
    cause = cause.cause;
  }
  return causes;
}

export function onErrorHandler({ ctx, error, path, type }: OnErrorOptions) {
  if (error.code === "UNAUTHORIZED" || isInvalidInput(error)) return;

  const httpStatus = getHTTPStatusCodeFromError(error);
  const isServerError = httpStatus >= 500;
  const log = isServerError ? console.error : console.warn;

  // The response omits the message, so this log is the only place that keeps it.
  log("trpc.request.failed", {
    code: error.code,
    errorName: error.name,
    httpStatus,
    message: error.message,
    path,
    requestId: ctx?.requestMeta.requestId ?? null,
    type,
    ...(isServerError && { stack: error.stack, causes: listCauses(error) }),
  });
}
