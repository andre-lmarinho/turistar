import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpLink } from "@trpc/client";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import { expect, screen, userEvent, within } from "storybook/test";
import superjson from "superjson";

import messages from "@/i18n/locales/en.json";
import { TRPCProvider } from "@/trpc/client";
import type { AppRouter } from "@/trpc/server/routers/_app";

import { CreateTripDialog, CreateTripDialogTrigger } from "./CreateTripDialog";

async function openDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Create a trip" }));
  return within(document.body).findByRole("dialog");
}

async function submitDialog(dialog: HTMLElement) {
  await userEvent.click(within(dialog).getByRole("button", { name: "Create a trip" }));
}

type CreateTripDialogStoryArgs = {
  initialCountry?: ComponentProps<typeof CreateTripDialogTrigger>["payload"];
};

const lisbon = { initialCountry: { name: "Lisbon", countryCode: "PT" } };

const storyClient = createTRPCClient<AppRouter>({
  links: [
    httpLink({
      url: "/storybook",
      transformer: superjson,
      fetch: async () => {
        throw new Error("Storybook simulated create failure.");
      },
    }),
  ],
});

function StoryProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={storyClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}

const meta = {
  title: "App/Dashboard/CreateTripDialog",
  parameters: { docs: { story: { inline: false, height: "36rem" } } },
  args: {},
  decorators: [
    (Story) => (
      <StoryProviders>
        <Story />
      </StoryProviders>
    ),
  ],
  render: ({ initialCountry }) => (
    <div className="flex min-h-96 justify-center pt-6">
      <CreateTripDialogTrigger
        payload={initialCountry}
        className="h-10 cursor-pointer rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-1 focus-visible:outline-offset-0">
        Create a trip
      </CreateTripDialogTrigger>
      <CreateTripDialog />
    </div>
  ),
} satisfies Meta<CreateTripDialogStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async ({ canvasElement }) => {
    await openDialog(canvasElement);
  },
};

export const WithInitialDestination: Story = {
  args: lisbon,
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(within(dialog).getByLabelText("Destination")).toHaveValue("Lisbon");
  },
};

export const MissingDestination: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await submitDialog(dialog);
    await within(dialog).findByText("Please choose a destination.");
  },
};

export const MissingDates: Story = {
  args: lisbon,
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: /Travel dates/ }));

    const firstDate = document.querySelector<HTMLButtonElement>("button[data-day]:not([disabled])");
    if (!firstDate) throw new Error("MissingDates story could not find a selectable calendar date.");
    await userEvent.click(firstDate);
    await userEvent.keyboard("{Escape}");
    await submitDialog(dialog);
    await within(dialog).findByText("Please select your travel dates.");
  },
};

export const MissingTripName: Story = {
  args: lisbon,
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.clear(within(dialog).getByRole("textbox", { name: "Trip name" }));
    await submitDialog(dialog);
    await within(dialog).findByText(messages.chooseTripName);
  },
};

export const CreateFailure: Story = {
  args: lisbon,
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);

    await submitDialog(dialog);
    await screen.findByText(messages.createPlanFailed);
  },
};
