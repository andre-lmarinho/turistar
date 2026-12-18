/// <reference types="vite/client" />

import type { Preview } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "next-themes";
import messages from "../src/i18n/locales/en.json";
import { TRPCReactProvider } from "../src/trpc/client";
import { Toaster } from "../src/ui/components/overlays";

import "../src/ui/theme.css";
import "leaflet/dist/leaflet.css";

// Docs pages show some stories in a frame. A story in a frame must not scroll the docs page.
if (window.frameElement?.id.startsWith("iframe--")) {
  const { focus } = HTMLElement.prototype;
  HTMLElement.prototype.focus = function () {
    focus.call(this, { preventScroll: true });
  };
  Element.prototype.scrollIntoView = () => {};
}

const preview: Preview = {
  tags: ["autodocs"],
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
        <TRPCReactProvider>
          <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
            <Story />
            <Toaster />
          </NextIntlClientProvider>
        </TRPCReactProvider>
      </ThemeProvider>
    ),
  ],
  parameters: {
    layout: "padded",
    options: {
      storySort: { method: "alphabetical" },
    },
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
