import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Button } from "./Button";
import { IconButton } from "./IconButton";

const variants = ["primary", "accent", "destructive", "ghost"] as const;

const meta = {
  title: "UI/Button",
  component: Button,
  args: { children: "Save changes" },
  argTypes: { icon: { control: false }, variant: { control: "select", options: variants } },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      {variants.map((variant) => (
        <Button key={variant} {...args} variant={variant} />
      ))}
    </div>
  ),
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: { variant: "primary" },
  render: (args) => <Button {...args} />,
};

export const Variants: Story = {};

export const WithIcon: Story = {
  args: { icon: "Plus", children: "Add activity" },
};

export const Loading: Story = {
  args: { loading: true, disabled: true },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const IconOnly: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <IconButton icon="Settings" label="Trip settings" />
      <IconButton icon="Trash2" label="Delete" variant="destructive" />
      <IconButton icon="X" label="Close" disabled />
    </div>
  ),
};
