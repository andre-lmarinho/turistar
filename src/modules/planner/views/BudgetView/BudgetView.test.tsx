import { render, waitFor } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { expect, it, vi } from "vitest";

import { BudgetView } from "./BudgetView";

const daysFrom = (...ids: string[]) => ids.map((id) => ({ id, label: id, activities: [] }));

it("reads expenses again only after a change of trip dates is saved", async () => {
  const readEntries = vi.fn().mockResolvedValue([]);
  mockTRPC({ "viewer.budget.entries": readEntries });
  const before = daysFrom("2026-12-07", "2026-12-08");
  const after = daysFrom("2026-12-08", "2026-12-09");
  const view = (days: typeof before, hasPendingChanges: boolean) => (
    <BudgetView
      planId="plan-1"
      active={false}
      days={days}
      initialEntries={[]}
      loadedAt="2026-12-07T12:00:00.000Z"
      hasPendingChanges={hasPendingChanges}
    />
  );
  const { rerender } = render(view(before, false));
  await waitFor(() => expect(readEntries).toHaveBeenCalledTimes(1));
  rerender(view(before, true));
  rerender(view(before, false));
  rerender(view(after, true));
  expect(readEntries).toHaveBeenCalledTimes(1);

  rerender(view(after, false));
  await waitFor(() => expect(readEntries).toHaveBeenCalledTimes(2));
});
