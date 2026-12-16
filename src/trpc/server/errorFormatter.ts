import type { TRPCDefaultErrorShape } from "@trpc/server";
import { z } from "zod";
import { ApplicationError } from "@/lib/errors";

type ErrorFormatterOptions = {
  error: {
    cause?: unknown;
  };
  shape: TRPCDefaultErrorShape;
};

export function errorFormatter({ error, shape }: ErrorFormatterOptions) {
  // Messages and stacks can contain IDs and database details. `onErrorHandler` logs the message.
  const { stack: _stack, ...data } = shape.data;

  // A ZodError outside input validation describes stored data, not the request.
  if (!(error.cause instanceof z.ZodError) || data.code !== "BAD_REQUEST") {
    const reason = error.cause instanceof ApplicationError ? error.cause.reason : undefined;
    return { ...shape, data: { ...data, ...(reason && { reason }) }, message: "Request failed." };
  }

  const zodError = error.cause.flatten();
  const firstFieldError = Object.values(zodError.fieldErrors).flat()[0];

  return {
    ...shape,
    data: {
      ...data,
      zodError,
    },
    message: firstFieldError ?? "Invalid request.",
  };
}
