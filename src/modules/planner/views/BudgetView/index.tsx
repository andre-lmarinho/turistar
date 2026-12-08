"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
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
}

export function BudgetView({ planId, days, initialEntries, active = true }: Props) {
  const t = useTranslations();
  const ledger = useBudgetLedger(planId, initialEntries);

  const categoryTotals = useMemo(() => sumCategoryTotals(days, ledger.entries), [days, ledger.entries]);
  const total = useMemo(() => sumTotal(categoryTotals), [categoryTotals]);

  if (!active) return null;

  return (
    <>
      <div className="bg-muted h-full w-full overflow-y-auto overscroll-contain p-3 scrollbar-thin">
        <div className="mx-auto max-w-6xl">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h2 className="heading-section min-w-0 wrap-anywhere">{t("modeBudget")}</h2>
            <ExpenseDialogTrigger render={<Button icon="Plus" />}>{t("addExpense")}</ExpenseDialogTrigger>
          </header>

          <section
            aria-labelledby="budget-total-heading"
            className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-6">
            <div className="min-w-0">
              <h3 id="budget-total-heading" className="text-base/6 font-semibold">
                {t("totalSpent")}
              </h3>
              <p className="mt-1 text-sm/5 text-muted-foreground">{t("allRecordedExpenses")}</p>
            </div>
            <AmountDisplay value={total} label={t("totalSpent")} variant="hero" />
          </section>

          {ledger.saveFailed ? (
            <div className="mt-3">
              <InputError message={t("budgetSaveFailed")} />
            </div>
          ) : null}

          <div className="mt-8 grid min-w-0 grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
            <ExpenseList
              className="order-1"
              entries={ledger.entries}
              disabled={ledger.isBusy || ledger.loadStatus === "error-empty"}
              loadStatus={ledger.loadStatus}
              isFetching={ledger.isFetching}
              onRetry={() => void ledger.refetch()}
              onDelete={ledger.removeEntry}
            />
            <CategoryBreakdown className="order-2" totals={categoryTotals} total={total} />
          </div>
        </div>
      </div>

      <ExpenseDialog ledger={ledger} />
    </>
  );
}
