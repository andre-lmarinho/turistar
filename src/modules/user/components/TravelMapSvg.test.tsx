import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TravelMapSvg } from "./TravelMapSvg";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

describe("TravelMapSvg", () => {
  it("opens country details on keyboard activation rather than on focus", () => {
    const onCountrySelect = vi.fn();
    render(
      <TravelMapSvg
        boundaries={[{ code: "br", name: "Brazil", path: "M0 0" }]}
        countryCodes={[]}
        onCountrySelect={onCountrySelect}
      />
    );

    const country = screen.getByRole("button", { name: "Brazil" });
    fireEvent.focus(country);
    expect(onCountrySelect).not.toHaveBeenCalled();

    fireEvent.keyDown(country, { key: "Enter" });

    const selectedCountry = onCountrySelect.mock.calls[0][0];
    expect(selectedCountry.trigger).toBe(country);
    expect(() => selectedCountry.anchor.getBoundingClientRect()).not.toThrow();
  });
});
