import { describe, expect, it } from "vitest";

import { currencyOptions, moneyFormat } from "./currency";

describe("moneyFormat", () => {
  it.each([
    ["en", "USD", "$1,234.50"],
    ["pt-BR", "BRL", "R$ 1.234,50"],
    ["pt-BR", "EUR", "€ 1.234,50"],
    ["en", "ARS", "$1,234.50"],
  ])("writes an amount in %s for %s", (locale, currency, expected) => {
    expect(moneyFormat(locale, currency).format(1234.5).replaceAll("\u00a0", " ")).toBe(expected);
  });

  it("has no cents in yen, but keeps the cents that someone typed", () => {
    const yen = moneyFormat("en", "JPY");
    expect(yen.format(1200)).toBe("¥1,200");
    expect(yen.format(12.5)).toBe("¥12.5");
  });

  it("separates the symbol from the amount", () => {
    expect(moneyFormat("pt-BR", "BRL").split(1234.5)).toEqual({ symbol: "R$", amount: "1.234,50" });
  });
});

it("starts with the common currencies, then names the others in alphabetical order", () => {
  const labels = currencyOptions("pt-BR").map(({ label }) => label.replaceAll("\u00a0", " "));
  expect(labels.slice(0, 3)).toEqual(["Dólar americano ($)", "Euro (€)", "Real brasileiro (R$)"]);
  const others = labels.slice(4);
  expect(others).toEqual(others.toSorted((a, b) => a.localeCompare(b, "pt-BR")));
});
