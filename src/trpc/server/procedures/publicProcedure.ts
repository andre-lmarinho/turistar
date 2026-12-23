import { TRPCError } from "@trpc/server";

import { ApplicationError } from "@/lib/errors";

import { procedure } from "../trpc";

const SLOW_PROCEDURE_MS = 1000;

export const publicProcedure = procedure
  .use(async ({ ctx, path, type, next }) => {
    const start = performance.now();
    const result = await next();
    const durationMs = Math.round(performance.now() - start);

    if (result.ok && durationMs >= SLOW_PROCEDURE_MS) {
      console.warn("trpc.procedure.slow", { durationMs, path, requestId: ctx.requestId, type });
    }

    return result;
  })
  .use(async ({ next }) => {
    const result = await next();
    if (result.ok || !(result.error.cause instanceof ApplicationError)) return result;

    const { code, message, cause } = result.error.cause;
    throw new TRPCError({ code, message, cause: cause ?? result.error.cause });
  });
