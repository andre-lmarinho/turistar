import { act, render, screen } from "@testing-library/react";
import { TRPCClientError } from "@trpc/client";
import { NextIntlClientProvider } from "next-intl";
import { expect, it } from "vitest";
import { createQueryClient } from "@/app/_trpc/query-client";
import en from "@/i18n/locales/en.json";
import pt from "@/i18n/locales/pt-BR.json";
import { Toaster, toastManager } from "@/ui/components/overlays";

const trpcError = (code: string) =>
  TRPCClientError.from({ error: { code: -32000, message: "raw planId=1", data: { code } } });

it("retranslates a fallback error without recreating the query client or losing cached data", async () => {
  const client = createQueryClient();
  client.setQueryData(["draft"], "saved draft");
  const { rerender } = render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
    </NextIntlClientProvider>
  );
  const mutation = client.getMutationCache().build(client, { mutationFn: () => Promise.reject(null) });
  await act(async () => {
    await mutation.execute(undefined).catch(() => {});
  });
  expect(await screen.findByText(en.unexpectedError)).toBeVisible();
  rerender(
    <NextIntlClientProvider locale="pt-BR" messages={pt}>
      <Toaster />
    </NextIntlClientProvider>
  );
  expect(screen.getByText(pt.unexpectedError)).toBeVisible();
  expect(client.getQueryData(["draft"])).toBe("saved draft");
  act(() => toastManager.close());
  client.clear();
});

it.each([
  ["the session message even when a screen owns the error", "UNAUTHORIZED", false, en.sessionEnded],
  ["nothing for a conflict that the screen explains", "CONFLICT", undefined, null],
  ["nothing for a precondition that the screen explains", "PRECONDITION_FAILED", undefined, null],
  ["nothing when a screen owns the error", "INTERNAL_SERVER_ERROR", false, null],
  ["the text that the mutation names", "INTERNAL_SERVER_ERROR", "budgetSaveFailed", en.budgetSaveFailed],
  ["the default text", "INTERNAL_SERVER_ERROR", undefined, en.unexpectedError],
] as const)("shows %s", async (_case, code, errorMessage, expected) => {
  const client = createQueryClient();
  render(<Toaster />);
  const mutation = client.getMutationCache().build(client, {
    mutationFn: () => Promise.reject(trpcError(code)),
    meta: { errorMessage },
  });
  await act(async () => {
    await mutation.execute(undefined).catch(() => {});
  });

  expect(screen.queryAllByRole("dialog").map((toast) => toast.textContent)).toEqual(
    expected ? [expected] : []
  );
  act(() => toastManager.close());
});
