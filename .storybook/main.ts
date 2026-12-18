import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { StorybookConfig } from "@storybook/nextjs-vite";

const projectDir = typeof __dirname !== "undefined" ? __dirname : dirname(fileURLToPath(import.meta.url));

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-a11y", "@storybook/addon-docs", "@storybook/addon-vitest"],
  framework: "@storybook/nextjs-vite",
  staticDirs: ["../public"],
  viteFinal: (viteConfig) => {
    const existingAlias = viteConfig.resolve?.alias;
    const alias = Array.isArray(existingAlias)
      ? existingAlias
      : Object.entries(existingAlias ?? {}).map(([find, replacement]) => ({ find, replacement }));

    viteConfig.resolve = {
      ...viteConfig.resolve,
      alias: [
        ...alias,
        // The real module reads request headers, which do not exist in a static preview.
        { find: /^next-intl\/server$/, replacement: resolve(projectDir, "nextIntlServer.ts") },
      ],
    };

    return viteConfig;
  },
};

export default config;
