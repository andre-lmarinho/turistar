/// <reference types="vite/client" />

import type { Preview } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "next-themes";
import { TRPCProvider } from "../src/app/_trpc/trpc-provider";
import messages from "../src/i18n/locales/en.json";
import { Toaster } from "../src/ui/components/overlays";

import "../src/ui/theme.css";

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Application theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "light",
  },
  decorators: [
    (Story, { globals }) => (
      <ThemeProvider attribute="class" forcedTheme={globals.theme} enableSystem={false}>
        <TRPCProvider>
          <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
            <Story />
            <Toaster />
          </NextIntlClientProvider>
        </TRPCProvider>
      </ThemeProvider>
    ),
  ],
  parameters: {
    layout: "padded",
    nextjs: {
      appDirectory: true,
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
