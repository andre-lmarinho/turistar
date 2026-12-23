"use client";

import { useFormatter, useTranslations } from "next-intl";

import { CATEGORY_KEYS } from "@/features/budget/types";
import { CURRENCY_SYMBOL } from "../../../lib/currency";
import { CATEGORY_META } from "../lib/categoryPresentation";
import { type CategoryTotals, formatAmount } from "../lib/money";

interface Props {
  totals: CategoryTotals;
  total: number;
}

export function CategoryBreakdown({ totals, total }: Props) {
  const t = useTranslations();
  const format = useFormatter();
  const sorted = CATEGORY_KEYS.toSorted((a, b) => totals[b] - totals[a]);

  return (
    <section className="min-w-0" aria-labelledby="budget-categories-heading">
      <h3 id="budget-categories-heading" className="mb-4 text-base/6 font-semibold">
        {t("categories")}
      </h3>

      {sorted.map((key) => {
        const { icon: Icon, color, labelKey } = CATEGORY_META[key];
        const value = totals[key];
        const percent = total > 0 ? Math.min(100, (value / total) * 100) : 0;
        const label = t(labelKey);

        return (
          <div key={key} className="py-3 first:pt-0 last:pb-0">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="flex min-w-0 items-center gap-2">
                <Icon size={16} aria-hidden="true" className="text-muted-foreground shrink-0" />
                <span className="wrap-anywhere text-sm">{label}</span>
              </span>
              <span className="wrap-anywhere text-sm font-medium tabular-nums">
                {CURRENCY_SYMBOL}
                {formatAmount(format, value)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
              aria-label={label}
              className="mt-2 h-1.5 rounded-full bg-card">
              <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
            </div>
          </div>
        );
      })}
    </section>
  );
}
