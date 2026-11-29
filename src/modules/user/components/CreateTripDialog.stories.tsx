import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";
import { userEvent, within } from "storybook/test";

import messages from "@/i18n/locales/en.json";

import { CreateTripDialog, CreateTripDialogTrigger } from "./CreateTripDialog";

async function openDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Create a trip" }));
  return within(document.body).findByRole("dialog");
}

async function submitDialog(dialog: HTMLElement) {
  await userEvent.click(within(dialog).getByRole("button", { name: "Create a trip" }));
}

type CreateTripDialogStoryArgs = {
  initialCountry?: {
    name: string;
    countryCode: string;
  };
};

const meta = {
  title: "App/User/CreateTripDialog",
  tags: ["autodocs"],
  args: {},
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <Story />
      </NextIntlClientProvider>
    ),
  ],
  render: ({ initialCountry }) => (
    <div className="flex min-h-96 justify-center pt-6">
      <CreateTripDialogTrigger
        payload={initialCountry}
        className="h-10 cursor-pointer rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2">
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
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Create a trip" }));
  },
};

export const WithInitialDestination: Story = {
  args: {
    initialCountry: {
      name: "Lisbon",
      countryCode: "PT",
    },
  },
  play: async ({ canvasElement }) => {
    await openDialog(canvasElement);
  },
};

export const MissingDestination: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await submitDialog(dialog);
    await within(dialog).findByRole("alert");
  },
};

export const MissingDates: Story = {
  args: {
    initialCountry: {
      name: "Lisbon",
      countryCode: "PT",
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: /Travel dates/ }));

    const firstDate = document.querySelector<HTMLButtonElement>("button[data-day]:not([disabled])");
    if (!firstDate) throw new Error("MissingDates story could not find a selectable calendar date.");
    await userEvent.click(firstDate);
    await submitDialog(dialog);
    await within(dialog).findByText("Please select your travel dates.");
  },
};

export const MissingTripName: Story = {
  args: {
    initialCountry: {
      name: "Lisbon",
      countryCode: "PT",
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.clear(within(dialog).getByRole("textbox", { name: "Trip name" }));
    await submitDialog(dialog);
    await within(dialog).findByRole("alert");
  },
};

export const CreateFailure: Story = {
  args: {
    initialCountry: {
      name: "Lisbon",
      countryCode: "PT",
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);

    const originalFetch = window.fetch;
    window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : input.href;
      if (url.includes("/api/trpc")) throw new Error("Storybook simulated create failure.");
      return originalFetch(input, init);
    };

    try {
      await submitDialog(dialog);
      await within(dialog).findByText("We couldn't create your trip. Try again.");
    } finally {
      window.fetch = originalFetch;
    }
  },
};
