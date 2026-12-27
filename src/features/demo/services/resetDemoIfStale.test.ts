import { resetDemoIfStale } from "./resetDemoIfStale";

vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: () => ({ rpc: async () => ({ data: null, error: new Error("db down") }) }),
}));

it("reports a failed reset without breaking the page", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  await expect(resetDemoIfStale()).resolves.toBeUndefined();

  expect(logged).toHaveBeenCalled();
});
