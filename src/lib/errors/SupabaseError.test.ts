import { describe, expect, it } from "vitest";

import { SupabaseError } from "./SupabaseError";

describe("SupabaseError", () => {
  it("names the operation and its arguments, without the undefined ones", () => {
    const error = new SupabaseError({
      operation: "fetchPlan",
      identifiers: { planId: "abc", n: 5, a: undefined },
    });

    expect(error.message).toBe("Supabase error during fetchPlan (planId=abc n=5).");
    expect(error.code).toBe("INTERNAL_SERVER_ERROR");
  });

  it("adds what the database reported and keeps it as the cause", () => {
    const cause = { message: "relation does not exist", details: "", hint: "check schema", code: "42P01" };
    const error = new SupabaseError({ operation: "fetchPlan", error: cause });

    expect(error.message).toBe(
      "Supabase error during fetchPlan. relation does not exist | check schema | code=42P01"
    );
    expect(error.cause).toBe(cause);
  });
});
