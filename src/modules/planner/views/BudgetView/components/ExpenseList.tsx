"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { DayPlan } from "@/features/activity/types";
import type { CategoryKey, Entry } from "@/features/budget/types";
import { ActivityDialogTrigger } from "@/modules/planner/components/ActivityDialog";
import { Button } from "@/ui/components/button";
import { surfaceStyles } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";

import { cn } from "@/ui/utils/cn";
import type { LoadStatus } from "../hooks/useBudgetLedger";
import { CATEGORY_META } from "../lib/categoryPresentation";
import { AmountDisplay } from "./AmountDisplay";
import { ExpenseDialogTrigger } from "./ExpenseDialog";

interface Props {
  className?: string;
  days: DayPlan[];
  entries: Entry[];
  disabled: boolean;
  loadStatus: LoadStatus;
  isFetching?: boolean;
  onRetry: () => void;
}

const rowStyles =
  "flex min-h-14 w-full min-w-0 cursor-pointer items-center gap-3 px-3 py-2.5 text-start motion-safe:transition-colors enabled:hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed sm:px-4";

/** Everything the trip total adds up: recorded expenses, then activities with a budget. */
export function ExpenseList({
  className,
  days,
  entries,
  disabled,
  loadStatus,
  isFetching = false,
  onRetry,
}: Props) {
  const t = useTranslations();
  const format = useFormatter();
  const activities = days.flatMap((day) =>
    day.activities.filter((activity) => activity.budget).map((activity) => ({ ...activity, dayId: day.id }))
  );
  const isEmpty = entries.length === 0 && activities.length === 0;
  const retry = (
    <Button variant="ghost" disabled={isFetching} loading={isFetching} onClick={onRetry}>
      {t("retry")}
    </Button>
  );

  return (
    <section className={cn("grid min-w-0 gap-4", className)} aria-labelledby="expenses-heading">
      <h3 id="expenses-heading" className="text-base/6 font-semibold">
        {t("expenses")}
      </h3>

      {loadStatus === "error-stale" ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-foreground">
          <span>{t("budgetStaleWarning")}</span>
          {retry}
        </div>
      ) : null}

      {loadStatus === "error-empty" ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed px-4 py-8">
          <InputError message={t("budgetLoadFailed")} />
          {retry}
        </div>
      ) : null}

      {loadStatus === "loading" ? (
        <div role="status" className="h-40 rounded-xl border bg-secondary motion-safe:animate-pulse">
          <span className="sr-only">{t("loadingDefault")}</span>
        </div>
      ) : !isEmpty ? (
        <ul
          aria-labelledby="expenses-heading"
          className={surfaceStyles({ className: "divide-y overflow-hidden" })}>
          {entries.map((entry) => (
            <li key={entry.id}>
              <ExpenseDialogTrigger payload={entry} disabled={disabled} className={rowStyles}>
                <RowContent name={entry.description} category={entry.category} amount={entry.amount} />
              </ExpenseDialogTrigger>
            </li>
          ))}
          {activities.map((activity) => (
            <li key={activity.id}>
              <ActivityDialogTrigger payload={{ activityId: activity.id }} className={rowStyles}>
                <RowContent
                  name={activity.title}
                  day={format.dateTime(new Date(activity.dayId), {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                    timeZone: "UTC",
                  })}
                  category="activities"
                  amount={activity.budget ?? 0}
                />
              </ActivityDialogTrigger>
            </li>
          ))}
        </ul>
      ) : loadStatus !== "error-empty" ? (
        <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-10 text-center text-sm">
          {t("noExpensesYet")}
        </p>
      ) : null}
    </section>
  );
}

interface RowContentProps {
  name: string;
  category: CategoryKey;
  amount: number;
  day?: string;
}

function RowContent({ name, category, amount, day }: RowContentProps) {
  const t = useTranslations();
  const { icon: Icon, labelKey } = CATEGORY_META[category];
  return (
    <>
      <span title={t(labelKey)} className="shrink-0 text-muted-foreground">
        <Icon size={18} aria-hidden="true" />
        <span className="sr-only">{t(labelKey)}</span>
      </span>{" "}
      <span className="min-w-0 flex-1 wrap-anywhere text-sm font-medium">
        {name}
        {day ? <span className="ms-2 text-xs font-normal text-muted-foreground">{day}</span> : null}
      </span>{" "}
      <AmountDisplay value={amount} label={t("amountLabel")} />
    </>
  );
}
