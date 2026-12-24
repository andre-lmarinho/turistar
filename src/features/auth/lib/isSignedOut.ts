import { isAuthError, isAuthSessionMissingError } from "@supabase/supabase-js";

const DEAD_SESSION_CODES = [
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_expired",
  "user_banned",
  "user_not_found",
];

/** Tells an auth error that means "nobody is signed in" from a failed check. */
export function isSignedOut(error: unknown): boolean {
  return (
    isAuthSessionMissingError(error) ||
    (isAuthError(error) && DEAD_SESSION_CODES.some((code) => code === error.code))
  );
}
