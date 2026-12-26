import { useLocale } from "next-intl";
import { createContext, useContext, useMemo } from "react";

import { moneyFormat } from "../lib/currency";

/** The currency of the open trip. */
export const TripCurrency = createContext("USD");

/** Writes amounts in the currency of the trip. */
export function useMoney() {
  const locale = useLocale();
  const currency = useContext(TripCurrency);
  return useMemo(() => moneyFormat(locale, currency), [locale, currency]);
}
