import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { useState } from "react";
import { expect, screen, userEvent, within } from "storybook/test";

import { DateRangePicker } from "./DateRangePicker";

function DateRangePickerStory({ value, ...args }: ComponentProps<typeof DateRangePicker>) {
  const [range, setRange] = useState(value);
  return <DateRangePicker {...args} value={range} onChange={setRange} />;
}

const meta = {
  title: "UI/DateRangePicker",
  component: DateRangePicker,
  parameters: { docs: { story: { inline: false, height: "26rem" } } },
  args: {
    value: { from: new Date(2026, 8, 5), to: new Date(2026, 8, 9) },
    onChange: () => {},
    className: "w-72",
  },
  argTypes: { value: { control: false } },
  render: (args) => <DateRangePickerStory {...args} />,
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Selected: Story = {};

export const Empty: Story = {
  args: { value: undefined },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const IconOnly: Story = {
  args: { iconOnly: true, className: undefined },
};

export const Open: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Sep 05 - Sep 09, 2026" }));
    await expect(screen.findByRole("dialog", { name: "Pick a date range" })).resolves.toBeInTheDocument();
  },
};
