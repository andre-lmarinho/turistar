import { buildTableMock, SUPABASE_ERRORS } from "@tests/utils/supabase";
import { describe, expect, it } from "vitest";

import { BudgetRepository } from "./BudgetRepository";

const entry = { description: "Train", category: "transport", amount: 200, day: null } as const;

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

  it.each([
    ["createEntry", (repo: BudgetRepository) => repo.createEntry("plan-1", entry)],
    ["updateEntry", (repo: BudgetRepository) => repo.updateEntry({ ...entry, id: "entry-1" })],
    ["deleteEntry", (repo: BudgetRepository) => repo.deleteEntry("entry-1")],
  ])("%s fails when it changes no row", async (operation, write) => {
    const { supabase } = buildTableMock("budget_entries", { data: null, error: SUPABASE_ERRORS.NOT_FOUND });

    await expect(write(new BudgetRepository(supabase))).rejects.toThrow(operation);
  });
});
