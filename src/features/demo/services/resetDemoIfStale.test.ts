import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseServerClient } from "@/supabase/server";

import { resetDemoIfStale } from "./resetDemoIfStale";

vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

const mockedCreateClient = vi.mocked(createSupabaseServerClient);

describe("resetDemoIfStale", () => {
  beforeEach(() => {
    mockedCreateClient.mockReset();
  });

  it("asks the database to reset the demo", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    mockedCreateClient.mockReturnValueOnce({ rpc } as unknown as ReturnType<
      typeof createSupabaseServerClient
    >);

    await resetDemoIfStale();

    expect(rpc).toHaveBeenCalledWith("maybe_reset_demo");
  });

  it("reports a failed reset without breaking the page", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    mockedCreateClient.mockReturnValueOnce({
      rpc: vi.fn().mockResolvedValue({ data: null, error: new Error("db down") }),
    } as unknown as ReturnType<typeof createSupabaseServerClient>);

    await expect(resetDemoIfStale()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalled();
  });
});
