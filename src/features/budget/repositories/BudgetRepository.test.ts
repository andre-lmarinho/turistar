import { buildTableMock } from "@tests/utils/supabase";
import { describe, expect, it } from "vitest";

import { BudgetRepository } from "./BudgetRepository";

describe("BudgetRepository", () => {
  it("fills in what a stored expense lacks", async () => {
    const { supabase } = buildTableMock("budget_entries", {
      data: [
        { id: "e1", description: "Hotel", category: "lodging", amount: 200, day: "2026-12-07" },
        { id: "e2", description: null, category: "unknown", amount: null, day: null },
      ],
      error: null,
    });

    await expect(new BudgetRepository(supabase).fetchEntries("plan-1")).resolves.toEqual([
      { id: "e1", description: "Hotel", category: "lodging", amount: 200, day: "2026-12-07" },
      { id: "e2", description: "", category: "transport", amount: 0, day: null },
    ]);
  });
});
