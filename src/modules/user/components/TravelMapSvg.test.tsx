import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TravelMapSvg } from "./TravelMapSvg";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

describe("TravelMapSvg", () => {
  it("keeps the focused country anchor usable after the focus event", () => {
    const onCountrySelect = vi.fn();
    render(
      <TravelMapSvg
        boundaries={[{ code: "br", name: "Brazil", path: "M0 0" }]}
        countryCodes={[]}
        onCountrySelect={onCountrySelect}
      />
    );

    fireEvent.focus(screen.getByRole("button", { name: "Brazil" }));

    const selectedCountry = onCountrySelect.mock.calls[0][0];
    expect(() => selectedCountry.anchor.getBoundingClientRect()).not.toThrow();
  });
});
