export type ApplicationErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "TOO_MANY_REQUESTS"
  | "INTERNAL_SERVER_ERROR";

/** Stable identifiers for failures that the UI explains with its own text. */
export type ApplicationErrorReason = "USER_NOT_REGISTERED";

export type ApplicationErrorOptions =
  | {
      /**
       * Underlying technical cause (e.g. an upstream Supabase error). Kept internal;
       * it must never leak into a user-facing message.
       */
      cause?: unknown;
      reason?: never;
    }
  | {
      /**
       * Sent to the browser as `error.data.reason`. It excludes `cause` because the
       * transport error carries the cause in place of this error when there is one.
       */
      reason: ApplicationErrorReason;
      cause?: never;
    };

/**
 * Transport-agnostic domain error. Independent of Next.js, Supabase and tRPC:
 * a single conversion to a transport error happens at the adapter boundary.
 *
 * `message` is for server logs; the tRPC error formatter keeps it out of
 * responses. The technical `cause` stays internal and must be redacted before
 * it reaches logs.
 */
export class ApplicationError extends Error {
  readonly reason?: ApplicationErrorReason;

  constructor(
    readonly code: ApplicationErrorCode,
    message: string,
    options: ApplicationErrorOptions = {}
  ) {
    super(message, options);
    this.name = "ApplicationError";
    this.reason = options.reason;
  }
}
