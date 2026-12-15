"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { CategoryKey, Entry } from "@/features/budget/types";
import { ActivityDialogTrigger } from "@/modules/planner/components/ActivityDialog";
import { Button } from "@/ui/components/button";
import { surfaceStyles } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";
import { cn } from "@/ui/utils/cn";

import type { LoadStatus } from "../hooks/useBudgetLedger";
import { CATEGORY_META } from "../lib/categoryPresentation";
import { formatTripDay } from "../lib/tripDay";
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

type Row = { kind: "expense"; entry: Entry } | { kind: "activity"; activity: Activity };

const rowAmount = (row: Row) => (row.kind === "expense" ? row.entry.amount : (row.activity.budget ?? 0));

/**
 * Groups everything the trip total adds up: costs of the whole trip first, then each day in order.
 * A day outside the trip keeps its group, so no amount is missing from the list.
 */
function groupByDay(days: DayPlan[], entries: Entry[]) {
  const groups = new Map<string | null, Row[]>();
  const add = (day: string | null, row: Row) => {
    const rows = groups.get(day);
    if (rows) rows.push(row);
    else groups.set(day, [row]);
  };
  for (const day of days) {
    for (const activity of day.activities) {
      if (activity.budget) add(day.id, { kind: "activity", activity });
    }
  }
  for (const entry of entries) add(entry.day ?? null, { kind: "expense", entry });
  return [...groups]
    .map(([day, rows]) => ({ day, rows }))
    .sort((a, b) => (a.day ?? "").localeCompare(b.day ?? ""));
}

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
  const groups = groupByDay(days, entries);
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
      ) : groups.length > 0 ? (
        groups.map(({ day, rows }) => {
          const headingId = `expenses-${day ?? "trip"}`;
          return (
            <div key={headingId} className="grid min-w-0 gap-2">
              <div className="flex items-baseline justify-between gap-3 px-3 text-sm/5 text-muted-foreground sm:px-4">
                <h4 id={headingId}>{day ? formatTripDay(format, day) : t("wholeTrip")}</h4>
                {rows.length > 1 ? (
                  <span className="tabular-nums">
                    $
                    {format.number(
                      rows.reduce((sum, row) => sum + rowAmount(row), 0),
                      { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                    )}
                  </span>
                ) : null}
              </div>
              <ul
                aria-labelledby={headingId}
                className={surfaceStyles({ className: "divide-y overflow-hidden" })}>
                {rows.map((row) =>
                  row.kind === "expense" ? (
                    <li key={row.entry.id}>
                      <ExpenseDialogTrigger payload={row.entry} disabled={disabled} className={rowStyles}>
                        <RowContent
                          name={row.entry.description}
                          category={row.entry.category}
                          amount={rowAmount(row)}
                        />
                      </ExpenseDialogTrigger>
                    </li>
                  ) : (
                    <li key={row.activity.id}>
                      <ActivityDialogTrigger payload={{ activityId: row.activity.id }} className={rowStyles}>
                        <RowContent name={row.activity.title} category="activities" amount={rowAmount(row)} />
                      </ActivityDialogTrigger>
                    </li>
                  )
                )}
              </ul>
            </div>
          );
        })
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
}

function RowContent({ name, category, amount }: RowContentProps) {
  const t = useTranslations();
  const { icon: Icon, labelKey } = CATEGORY_META[category];
  return (
    <>
      <span title={t(labelKey)} className="shrink-0 text-muted-foreground">
        <Icon size={18} aria-hidden="true" />
        <span className="sr-only">{t(labelKey)}</span>
      </span>{" "}
      <span className="min-w-0 flex-1 wrap-anywhere text-sm font-medium">{name}</span>{" "}
      <AmountDisplay value={amount} label={t("amountLabel")} />
    </>
  );
}
