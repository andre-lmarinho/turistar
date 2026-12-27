import { resolve } from "node:path";

import type { StorybookConfig } from "@storybook/nextjs-vite";
import { mergeConfig } from "vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-a11y", "@storybook/addon-docs", "@storybook/addon-vitest"],
  framework: "@storybook/nextjs-vite",
  staticDirs: ["../public"],
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, {
      resolve: {
        alias: [
          // The real module reads request headers, which do not exist in a static preview.
          { find: /^next-intl\/server$/, replacement: resolve(import.meta.dirname, "nextIntlServer.ts") },
        ],
      },
    }),
};

export default config;
