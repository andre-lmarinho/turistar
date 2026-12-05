"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import type { DayPlan } from "@/features/activity/types";
import type { Entry } from "@/features/budget/types";
import { Button, buttonVariants } from "@/ui/components/button";
import { InputError } from "@/ui/components/form";
import { Plus } from "@/ui/components/icon";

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
      <div className="bg-muted h-full w-full overflow-y-auto overscroll-contain p-4 scrollbar-thin md:p-6">
        {ledger.error ? (
          <div className="mb-5 space-y-2">
            <InputError message={t("budgetLoadFailed")} />
            <Button variant="ghost" disabled={ledger.isFetching} onClick={() => void ledger.refetch()}>
              {t("retry")}
            </Button>
          </div>
        ) : null}

        <div className="mx-auto max-w-6xl">
          <header className="mb-8 flex items-center justify-between gap-4">
            <h2 className="min-w-0 truncate text-2xl font-semibold tracking-[-0.03em]">{t("modeBudget")}</h2>
            <ExpenseDialogTrigger className={`${buttonVariants()} shrink-0 gap-2`}>
              <Plus className="size-4" aria-hidden="true" />
              {t("addExpense")}
            </ExpenseDialogTrigger>
          </header>

          <section
            aria-label={t("totalSpent")}
            className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-6">
            <div className="min-w-0">
              <h3 className="text-muted-foreground text-sm font-medium">{t("totalSpent")}</h3>
              <p className="text-muted-foreground mt-1 text-xs">{t("allRecordedExpenses")}</p>
            </div>
            <AmountDisplay value={total} label={t("totalSpent")} variant="hero" />
          </section>

          {ledger.saveFailed ? (
            <div className="mt-3">
              <InputError message={t("budgetSaveFailed")} />
            </div>
          ) : null}

          <div className="mt-8 grid min-w-0 grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
            <ExpenseList
              className="order-1"
              entries={ledger.entries}
              disabled={ledger.isBusy || Boolean(ledger.error)}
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
