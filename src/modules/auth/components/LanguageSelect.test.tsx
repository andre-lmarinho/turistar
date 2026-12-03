import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "@/i18n/locales/en.json";

import { LanguageSelect } from "./LanguageSelect";

const mocks = vi.hoisted(() => ({
  setLocale: vi.fn(),
}));

vi.mock("@/i18n/actions", () => ({ setLocale: mocks.setLocale }));

function renderLanguageSelect() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LanguageSelect />
    </NextIntlClientProvider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.setLocale.mockResolvedValue(undefined);
});

describe("LanguageSelect", () => {
  it("saves the selected language", async () => {
    renderLanguageSelect();

    fireEvent.click(screen.getByRole("combobox", { name: en.language }));
    const portuguese = await screen.findByRole("option", { name: "Português (Brasil)" });
    fireEvent.keyDown(portuguese, { key: "Enter" });

    expect(mocks.setLocale).toHaveBeenCalledWith("pt-BR");
  });

  it("shows an accessible error when saving the language fails", async () => {
    mocks.setLocale.mockRejectedValue(new Error("Preference could not be saved"));
    renderLanguageSelect();

    fireEvent.click(screen.getByRole("combobox", { name: en.language }));
    const portuguese = await screen.findByRole("option", { name: "Português (Brasil)" });
    fireEvent.keyDown(portuguese, { key: "Enter" });

    expect(await screen.findByRole("alert")).toHaveTextContent(en.languageError);
    expect(screen.getByRole("combobox", { name: en.language })).toHaveAttribute(
      "aria-describedby",
      expect.any(String)
    );
  });
});
