"use client";

import { useFormatter, useTranslations } from "next-intl";

import { CATEGORY_KEYS, type CategoryTotals } from "@/features/budget/types";

import { CATEGORY_META } from "../lib/categoryPresentation";

interface Props {
  className?: string;
  totals: CategoryTotals;
  total: number;
}

export function CategoryBreakdown({ className, totals, total }: Props) {
  const t = useTranslations();
  const format = useFormatter();

  const sorted = [...CATEGORY_KEYS].sort((a, b) => totals[b] - totals[a]);

  return (
    <section className={`min-w-0 ${className ?? ""}`} aria-labelledby="budget-categories-heading">
      <h2 id="budget-categories-heading" className="mb-4 text-sm font-semibold tracking-[-0.01em]">
        {t("categories")}
      </h2>

      {total <= 0 ? (
        <EmptyState>{t("noExpensesYet")}</EmptyState>
      ) : (
        <div className="divide-y">
          {sorted.map((key) => {
            const meta = CATEGORY_META[key];
            const value = totals[key];
            const percent = Math.min(100, (value / total) * 100);
            const label = t(meta.labelKey);
            const Icon = meta.icon;

            return (
              <div key={key} className="py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon size={16} aria-hidden="true" className="text-muted-foreground shrink-0" />
                    <span className="truncate text-sm">{label}</span>
                  </span>
                  <span className="shrink-0 text-sm font-medium tabular-nums">
                    ${format.number(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(percent)}
                  aria-label={`${label} ${t("usage")} ${Math.round(percent)}%`}
                  className="bg-muted mt-2 h-1.5 rounded-full">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${percent}%`, backgroundColor: meta.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-6 text-center text-sm">
      {children}
    </p>
  );
}
