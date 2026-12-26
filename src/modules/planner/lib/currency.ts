import type { useFormatter } from "next-intl";

type Formatter = Pick<ReturnType<typeof useFormatter>, "number">;

export const CURRENCY_SYMBOL = "$";

export function formatAmount(format: Formatter, value: number): string {
  return format.number(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatMoney(format: Formatter, value: number): string {
  return `${CURRENCY_SYMBOL}${formatAmount(format, value)}`;
}
