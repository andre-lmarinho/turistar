import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { BudgetView } from "./BudgetView";

const refetch = vi.hoisted(() => vi.fn());

vi.mock("./hooks/useBudgetLedger", () => ({
  useBudgetLedger: () => ({ entries: [], isStale: false, isFetching: false, isBusy: false, refetch }),
}));

const daysFrom = (...ids: string[]) => ids.map((id) => ({ id, label: id, activities: [] }));

it("reads expenses again only after a change of trip dates is saved", () => {
  const before = daysFrom("2026-12-07", "2026-12-08");
  const after = daysFrom("2026-12-08", "2026-12-09");
  const view = (days: typeof before, hasPendingChanges: boolean) => (
    <BudgetView
      planId="plan-1"
      active={false}
      days={days}
      initialEntries={[]}
      hasPendingChanges={hasPendingChanges}
    />
  );
  const { rerender } = render(view(before, false));
  rerender(view(before, true));
  rerender(view(before, false));
  expect(refetch).not.toHaveBeenCalled();

  rerender(view(after, true));
  expect(refetch).not.toHaveBeenCalled();
  rerender(view(after, false));
  expect(refetch).toHaveBeenCalledTimes(1);
});
