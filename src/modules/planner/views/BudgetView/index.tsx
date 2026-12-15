"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import type { DayPlan } from "@/features/activity/types";
import type { Entry } from "@/features/budget/types";
import { Button } from "@/ui/components/button";
import { InputError } from "@/ui/components/inputs";

import { AmountDisplay } from "./components/AmountDisplay";
import { CategoryBreakdown } from "./components/CategoryBreakdown";
import { ExpenseDialog, ExpenseDialogTrigger } from "./components/ExpenseDialog";
import { ExpenseList } from "./components/ExpenseList";
import { useBudgetLedger } from "./hooks/useBudgetLedger";
import { sumCategoryTotals, sumTotal } from "./lib/money";

interface Props {
  planId: string;
  days: DayPlan[];
  initialEntries?: Entry[];
  active?: boolean;
  /** True while itinerary changes are not saved yet. */
  hasPendingChanges?: boolean;
}

export function BudgetView({
  planId,
  days,
  initialEntries,
  active = true,
  hasPendingChanges = false,
}: Props) {
  const t = useTranslations();
  const ledger = useBudgetLedger(planId, initialEntries);

  // The database moves the days of expenses when the trip dates change, so read them again.
  const { refetch } = ledger;
  const tripDays = days.map((day) => day.id).join();
  const loadedTripDays = useRef(tripDays);
  useEffect(() => {
    if (hasPendingChanges || loadedTripDays.current === tripDays) return;
    loadedTripDays.current = tripDays;
    void refetch();
  }, [hasPendingChanges, refetch, tripDays]);

  const categoryTotals = useMemo(() => sumCategoryTotals(days, ledger.entries), [days, ledger.entries]);
  const total = useMemo(() => sumTotal(categoryTotals), [categoryTotals]);

  // Without the expenses, the sum would only cover activities.
  const isTotalKnown = ledger.loadStatus === "ready" || ledger.loadStatus === "error-stale";

  if (!active) return null;

  return (
    <>
      <div className="bg-muted h-full w-full overflow-y-auto overscroll-contain p-3 scrollbar-thin">
        <div className="mx-auto max-w-6xl">
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-sm/5 text-muted-foreground">{t("tripTotal")}</h2>
              {isTotalKnown ? (
                <AmountDisplay value={total} label={t("tripTotal")} variant="hero" />
              ) : (
                <p className="text-3xl/tight font-semibold sm:text-5xl/tight">—</p>
              )}
            </div>
            <ExpenseDialogTrigger render={<Button icon="Plus" />}>{t("addExpense")}</ExpenseDialogTrigger>
          </header>

          {ledger.saveFailed ? (
            <div className="mb-4">
              <InputError message={t("budgetSaveFailed")} />
            </div>
          ) : null}

          <div className="grid min-w-0 grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
            <ExpenseList
              days={days}
              entries={ledger.entries}
              disabled={ledger.isBusy || ledger.loadStatus === "error-empty"}
              loadStatus={ledger.loadStatus}
              isFetching={ledger.isFetching}
              onRetry={() => void ledger.refetch()}
            />
            <CategoryBreakdown totals={categoryTotals} total={total} />
          </div>
        </div>
      </div>

      <ExpenseDialog ledger={ledger} days={days} />
    </>
  );
}
