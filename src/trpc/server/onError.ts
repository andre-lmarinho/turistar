import type { FetchHandlerRequestOptions } from "@trpc/server/adapters/fetch";
import { getHTTPStatusCodeFromError } from "@trpc/server/http";

import type { appRouter } from "./routers/_app";

type OnErrorOptions = Parameters<NonNullable<FetchHandlerRequestOptions<typeof appRouter>["onError"]>>[0];

export function onErrorHandler({ ctx, error, path, type }: OnErrorOptions) {
  const httpStatus = getHTTPStatusCodeFromError(error);
  const log = httpStatus < 500 ? console.warn : console.error;

  // The response omits the message, so this log is the only place that keeps it.
  log("trpc.request.failed", {
    code: error.code,
    errorName: error.name,
    httpStatus,
    message: error.message,
    path,
    requestId: ctx?.requestMeta.requestId ?? null,
    type,
  });
}
