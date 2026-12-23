import { ApplicationError } from "./ApplicationError";

type SupabaseErrorContext = {
  operation: string;
  identifiers?: Record<string, string | number | boolean | null | undefined>;
  error?: unknown;
};

function describeContext({ operation, identifiers = {}, error }: SupabaseErrorContext): string {
  const ids = Object.entries(identifiers)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${value}`);
  const { message, details, hint, code } = Object(error);
  const reasons = [message, details, hint, code && `code=${code}`].filter(Boolean);
  const context = ids.length > 0 ? `${operation} (${ids.join(" ")})` : operation;
  return [`Supabase error during ${context}.`, reasons.join(" | ")].filter(Boolean).join(" ");
}

/** A Supabase call failed. The message names the operation and its arguments, and is for logs only. */
export class SupabaseError extends ApplicationError {
  constructor(context: SupabaseErrorContext) {
    super("INTERNAL_SERVER_ERROR", describeContext(context), { cause: context.error });
    this.name = "SupabaseError";
  }
}
