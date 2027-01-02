/** ISO 4217 codes. The list starts with the common ones, because a phone cannot type to find an option. */
const COMMON = "USD EUR BRL GBP".split(" ");
const OTHERS =
  "AED ARS AUD BOB CAD CHF CLP CNY COP CRC CZK DKK DOP EGP HKD HUF IDR ILS INR ISK JPY KRW MAD MXN MYR NOK NZD PEN PHP PLN PYG RON SEK SGD THB TRY TWD UYU VND ZAR".split(
    " "
  );

/** Shows the decimals that people expect in the currency, but never hides cents that someone typed. */
export function moneyFormat(locale: string, currency: string) {
  const format = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 2,
  });
  const split = (value: number) => {
    const parts = format.formatToParts(value);
    const text = (isSymbol: boolean) =>
      parts
        .filter(({ type }) => (type === "currency") === isSymbol)
        .map((part) => part.value)
        .join("")
        .trim();
    return { symbol: text(true), amount: text(false) };
  };
  return { format: (value: number) => format.format(value), split, symbol: split(0).symbol };
}

/** Currencies by their name in the language, such as "Euro (€)". */
export function currencyOptions(locale: string) {
  const names = new Intl.DisplayNames(locale, { type: "currency" });
  const toOption = (value: string) => {
    const name = names.of(value) ?? value;
    const label = `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`;
    return { value, label: `${label} (${moneyFormat(locale, value).symbol})` };
  };
  return [
    ...COMMON.map(toOption),
    ...OTHERS.map(toOption).sort((a, b) => a.label.localeCompare(b.label, locale)),
  ];
}
