import { useLocale } from "next-intl";
import { createContext, useContext, useMemo } from "react";

import { moneyFormat } from "@/modules/planner/lib/currency";

export const TripCurrency = createContext("USD");

export function useMoney() {
  const locale = useLocale();
  const currency = useContext(TripCurrency);
  return useMemo(() => moneyFormat(locale, currency), [locale, currency]);
}
