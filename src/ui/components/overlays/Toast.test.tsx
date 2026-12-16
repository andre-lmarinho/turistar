import { act, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it } from "vitest";
import en from "@/i18n/locales/en.json";
import pt from "@/i18n/locales/pt-BR.json";
import { Toaster, toast, toastManager } from "@/ui/components/overlays";

it("retranslates a fallback error when the language changes", async () => {
  const { rerender } = render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
    </NextIntlClientProvider>
  );
  act(() => {
    toast.error();
  });
  expect(await screen.findByText(en.unexpectedError)).toBeVisible();
  rerender(
    <NextIntlClientProvider locale="pt-BR" messages={pt}>
      <Toaster />
    </NextIntlClientProvider>
  );
  expect(screen.getByText(pt.unexpectedError)).toBeVisible();
  act(() => toastManager.close());
});
