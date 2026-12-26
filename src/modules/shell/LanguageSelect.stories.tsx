import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import { LanguageSelect } from "./LanguageSelect";

const meta = {
  title: "App/Shell/LanguageSelect",
  component: LanguageSelect,
  parameters: { docs: { story: { inline: false, height: "14rem" } } },
  render: () => (
    <div className="flex justify-end">
      <LanguageSelect />
    </div>
  ),
} satisfies Meta<typeof LanguageSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("combobox", { name: "Language" })).toHaveTextContent(
      "English"
    );
  },
};

export const Open: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("combobox", { name: "Language" }));
    const options = await screen.findAllByRole("option");
    await expect(options.map((option) => option.textContent)).toEqual(["English", "Português (Brasil)"]);
    await expect(screen.getByRole("option", { name: "English" })).toHaveAttribute("aria-selected", "true");
  },
};
