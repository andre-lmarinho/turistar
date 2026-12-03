/// <reference types="vite/client" />

import type { Preview } from "@storybook/nextjs-vite";
import { ThemeProvider } from "next-themes";
import { TRPCProvider } from "../src/app/_trpc/trpc-provider";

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
          <Story />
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
