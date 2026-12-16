import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useForm } from "react-hook-form";
import { expect, userEvent, within } from "storybook/test";

import { EmailField } from "./EmailField";
import { Form } from "./Form";
import { InputField } from "./Input";
import { InputError } from "./InputError";
import { PasswordField } from "./PasswordField";
import { Select } from "./Select";

const roles = [
  { value: "member", label: "Member" },
  { value: "admin", label: "Admin" },
];

const errors = {
  username: { type: "manual", message: "usernameTaken" },
  email: { type: "manual", message: "emailInvalid" },
  password: { type: "manual", message: "passwordMinLength" },
};

function FieldsExample({ disabled = false, invalid = false }: { disabled?: boolean; invalid?: boolean }) {
  const form = useForm({
    defaultValues: invalid
      ? { username: "ana-silva", email: "ana@", password: "123" }
      : { username: "ana-silva", email: "ana@example.test", password: "secret" },
    errors: invalid ? errors : undefined,
  });
  return (
    <Form form={form} onSubmit={() => {}} className="grid max-w-sm gap-4">
      <InputField label="Username" disabled={disabled} {...form.register("username")} />
      <EmailField label="Email" disabled={disabled} {...form.register("email")} />
      <PasswordField label="Password" disabled={disabled} {...form.register("password")} />
      <div>
        <Select
          label="Role"
          options={roles}
          defaultValue="member"
          disabled={disabled}
          triggerProps={{ "aria-invalid": invalid }}
        />
        {invalid ? <InputError message="Choose a role." /> : null}
      </div>
    </Form>
  );
}

/** Text, email, password, and select fields in the same state. */
const meta = {
  title: "UI/Fields",
  component: FieldsExample,
  parameters: { docs: { story: { inline: false, height: "28rem" } } },
  args: { disabled: false, invalid: false },
} satisfies Meta<typeof FieldsExample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Invalid: Story = {
  args: { invalid: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("alert")).toHaveLength(4);
    await expect(canvas.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email.");
  },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const VisiblePassword: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Show password" }));
    await expect(canvas.getByLabelText("Password")).toHaveAttribute("type", "text");
  },
};
