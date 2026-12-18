import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent } from "@testing-library/react";
import { createTRPCClient, httpLink } from "@trpc/client";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import { expect, screen, userEvent, within } from "storybook/test";
import superjson from "superjson";
import type { Entry } from "@/features/budget/types";
import { daysWithBudget, entriesByCategory } from "@/modules/planner/views/BudgetView/stories.fixtures";
import { TRPCProvider } from "@/trpc/client";
import type { AppRouter } from "@/trpc/server/routers/_app";

import { BudgetView } from "./BudgetView";

type LoadMode = "ready" | "error-once";
type StoryArgs = ComponentProps<typeof BudgetView> & {
  loadMode?: LoadMode;
  failCreate?: boolean;
};

type StoryState = {
  entries: Entry[];
  loadCalls: number;
};

function response(data: unknown) {
  return Response.json({ result: { data: superjson.serialize(data) } });
}

function failure(path: string): never {
  throw new Error(`Storybook simulated tRPC failure for ${path}.`);
}

function parseInput(url: URL, init?: RequestInit) {
  const raw =
    init?.method === "GET" || init?.body == null
      ? url.searchParams.get("input")
      : typeof init.body === "string"
        ? init.body
        : null;
  if (!raw) return undefined;
  const parsed: unknown = JSON.parse(raw);
  return superjson.deserialize(parsed as Parameters<typeof superjson.deserialize>[0]);
}

function createStoryClient(loadMode: LoadMode, failCreate: boolean, state: StoryState) {
  return createTRPCClient<AppRouter>({
    links: [
      httpLink({
        url: "/storybook",
        transformer: superjson,
        fetch: async (input, init) => {
          const url = new URL(String(input), window.location.origin);
          const path = url.pathname.split("/").at(-1) ?? "";
          const payload = parseInput(url, init) as
            | { planId?: string; entryId?: string; payload?: Omit<Entry, "id">; entry?: Entry }
            | undefined;

          if (path === "viewer.budget.get") {
            state.loadCalls += 1;
            if (loadMode === "error-once" && state.loadCalls === 1) return failure(path);
            return response({ budget: 0, entries: state.entries });
          }

          if (path === "viewer.budget.createEntry") {
            if (failCreate) return failure(path);
            const id = `storybook-${Date.now()}`;
            if (payload?.payload) state.entries = [...state.entries, { ...payload.payload, id }];
            return response(id);
          }

          if (path === "viewer.budget.updateEntry") {
            if (payload?.entry) {
              state.entries = state.entries.map((entry) =>
                entry.id === payload.entry?.id ? payload.entry : entry
              );
            }
            return response(null);
          }

          if (path === "viewer.budget.deleteEntry") {
            state.entries = state.entries.filter((entry) => entry.id !== payload?.entryId);
            return response(null);
          }

          return failure(path);
        },
      }),
    ],
  });
}

function BudgetViewProviders({
  children,
  loadMode,
  failCreate,
  initialEntries,
}: {
  children: ReactNode;
  loadMode: LoadMode;
  failCreate: boolean;
  initialEntries?: Entry[];
}) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [state] = useState<StoryState>(() => ({
    entries: initialEntries ?? [],
    loadCalls: 0,
  }));
  const [client] = useState(() => createStoryClient(loadMode, failCreate, state));

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={client} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}

const meta = {
  title: "App/Planner/BudgetView",
  component: BudgetView,
  parameters: { docs: { story: { inline: false, height: "46rem" } } },
  args: {
    planId: "storybook-budget",
    days: daysWithBudget,
    initialEntries: entriesByCategory,
    loadMode: "ready",
    failCreate: false,
  },
  render: ({ days, initialEntries, loadMode = "ready", failCreate = false, active = true }) => (
    <BudgetViewStory
      key={`${loadMode}-${failCreate}-${initialEntries?.length ?? 0}-${active}`}
      days={days}
      initialEntries={initialEntries}
      loadMode={loadMode}
      failCreate={failCreate}
      active={active}
    />
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

function BudgetViewStory({
  days,
  initialEntries,
  loadMode,
  failCreate,
  active,
}: {
  days: StoryArgs["days"];
  initialEntries?: Entry[];
  loadMode: LoadMode;
  failCreate: boolean;
  active: boolean;
}) {
  return (
    <BudgetViewProviders loadMode={loadMode} failCreate={failCreate} initialEntries={initialEntries}>
      <div className="h-168 overflow-hidden rounded-xl border">
        <BudgetView planId="storybook-budget" days={days} initialEntries={initialEntries} active={active} />
      </div>
    </BudgetViewProviders>
  );
}

async function openCreateDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Add expense" }));
  return within(document.body).findByRole("dialog", { name: "Add expense" });
}

export const Default: Story = {};

export const OnlyActivityCosts: Story = {
  args: { initialEntries: [] },
};

export const NoExpenses: Story = {
  args: { days: [], initialEntries: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No expenses yet")).toBeVisible();
  },
};

export const LoadError: Story = {
  args: { loadMode: "error-once", initialEntries: undefined },
  play: async ({ canvasElement }) => {
    const expenses = within(within(canvasElement).getByRole("region", { name: "Expenses" }));
    await expect(expenses.findByRole("alert")).resolves.toHaveTextContent(
      "Could not load expenses. Please try again."
    );
    await expect(expenses.getByRole("button", { name: "Retry" })).toBeEnabled();
  },
};

export const LoadErrorWithStaleExpenses: Story = {
  args: { loadMode: "error-once", initialEntries: entriesByCategory },
  play: async ({ canvasElement }) => {
    const expenses = within(within(canvasElement).getByRole("region", { name: "Expenses" }));
    await expect(expenses.findByRole("status")).resolves.toHaveTextContent(
      "Expenses may be out of date. Try reloading."
    );
    await expect(expenses.getByRole("button", { name: "Retry" })).toBeEnabled();
    // 6 expenses and 3 activities with a budget.
    await expect(expenses.getAllByRole("listitem")).toHaveLength(9);
  },
};

export const SaveFailure: Story = {
  args: { failCreate: true },
  play: async ({ canvasElement }) => {
    const dialog = within(await openCreateDialog(canvasElement));
    fireEvent.change(dialog.getByRole("textbox", { name: "Description" }), {
      target: { value: "Coffee" },
    });
    fireEvent.change(dialog.getByRole("textbox", { name: "Amount" }), { target: { value: "4.50" } });
    await userEvent.click(dialog.getByRole("button", { name: "Save entry" }));
    await screen.findByText("Could not save the expense. Please try again.");
  },
};

export const Inactive: Story = {
  args: { active: false },
};
