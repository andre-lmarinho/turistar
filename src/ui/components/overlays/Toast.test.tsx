import { act, render, screen } from "@testing-library/react";
import { TRPCClientError } from "@trpc/client";
import { NextIntlClientProvider } from "next-intl";
import { expect, it } from "vitest";
import { createQueryClient } from "@/app/_trpc/query-client";
import en from "@/i18n/locales/en.json";
import pt from "@/i18n/locales/pt-BR.json";
import { Toaster, toastManager } from "@/ui/components/overlays";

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
  ["a generic message for an unexpected error", { code: "INTERNAL_SERVER_ERROR" }, 1],
  ["nothing when the form explains the reason", { code: "NOT_FOUND", reason: "USER_NOT_REGISTERED" }, 0],
  ["nothing when the form explains the conflict", { code: "CONFLICT" }, 0],
])("shows %s", async (_case, data, count) => {
  const client = createQueryClient();
  render(<Toaster />);
  const error = TRPCClientError.from({ error: { code: -32603, message: "planId=plan-1 code=P0001", data } });
  const mutation = client.getMutationCache().build(client, { mutationFn: () => Promise.reject(error) });
  await act(async () => {
    await mutation.execute(undefined).catch(() => {});
  });

  expect(screen.queryAllByText(en.unexpectedError)).toHaveLength(count);
  expect(document.body).not.toHaveTextContent("planId");
  act(() => toastManager.close());
  client.clear();
});
