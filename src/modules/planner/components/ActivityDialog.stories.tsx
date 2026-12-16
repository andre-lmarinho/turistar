import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useState } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import type { Activity, DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { Button } from "@/ui/components/button";

import { ActivityDialog, ActivityDialogTrigger, activityDialogHandle } from "./ActivityDialog";
import {
  activityWithDetails,
  daysWithActivities,
  longActivity,
  populatedDay,
} from "./ActivityDialog.stories.fixtures";

type DialogPayload = { activityId: string } | { dayId: string };

type StoryArgs = {
  initialDays: DayPlan[];
  payload: DialogPayload;
  createResult?: boolean;
};

function appendActivity(days: DayPlan[], dayId: string, activity: Activity): DayPlan[] {
  return days.map((day) => (day.id === dayId ? { ...day, activities: [...day.activities, activity] } : day));
}

function patchActivity(days: DayPlan[], activityId: string, patch: Partial<Activity>): DayPlan[] {
  return days.map((day) => ({
    ...day,
    activities: day.activities.map((activity) =>
      activity.id === activityId ? { ...activity, ...patch } : activity
    ),
  }));
}

function removeActivity(days: DayPlan[], activityId: string): DayPlan[] {
  return days.map((day) => ({
    ...day,
    activities: day.activities.filter((activity) => activity.id !== activityId),
  }));
}

function moveToDay(days: DayPlan[], activityId: string, { toDayId }: ActivityDestination): DayPlan[] {
  const activity = days.flatMap((day) => day.activities).find((item) => item.id === activityId);
  if (!activity) return days;
  return days.map((day) => ({
    ...day,
    activities:
      day.id === toDayId
        ? [...day.activities.filter((item) => item.id !== activityId), activity]
        : day.activities.filter((item) => item.id !== activityId),
  }));
}

function StoryHarness({ initialDays, payload, createResult = true }: StoryArgs) {
  const [days, setDays] = useState(initialDays);
  return (
    <div className="flex min-h-96 items-start justify-center pt-6">
      <ActivityDialogTrigger payload={payload} render={<Button />} className="h-10 rounded-md px-4">
        Open activity
      </ActivityDialogTrigger>
      <ActivityDialog
        days={days}
        destCoords={null}
        createActivity={(dayId, activity) => {
          if (!createResult) return false;
          setDays((current) => appendActivity(current, dayId, activity));
          return true;
        }}
        updateActivity={(activityId, patch) => {
          setDays((current) => patchActivity(current, activityId, patch));
        }}
        deleteActivity={(activityId) => {
          setDays((current) => removeActivity(current, activityId));
        }}
        moveActivity={(activityId, destination) => {
          setDays((current) => moveToDay(current, activityId, destination));
        }}
      />
    </div>
  );
}

async function openDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Open activity" }));
  return within(document.body).findByRole("dialog");
}

const meta = {
  title: "App/Planner/ActivityDialog",
  component: StoryHarness,
  parameters: { docs: { story: { inline: false, height: "36rem" } } },
  args: {
    initialDays: daysWithActivities,
    payload: { activityId: activityWithDetails.id },
    createResult: true,
  },
  decorators: [
    (Story) => {
      useEffect(() => () => activityDialogHandle.close(), []);
      return <Story />;
    },
  ],
  render: (args) => <StoryHarness {...args} />,
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Create: Story = {
  args: { payload: { dayId: populatedDay.id } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await expect(dialog.getByRole("heading", { name: "Add activity" })).toBeInTheDocument();
    await expect(dialog.getByRole("textbox", { name: "Title" })).toHaveValue("");
    await expect(dialog.queryByRole("button", { name: "Delete activity" })).not.toBeInTheDocument();
    await expect(dialog.getByRole("button", { name: "Add activity" })).toBeInTheDocument();
  },
};

export const Edit: Story = {
  args: { payload: { activityId: activityWithDetails.id } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await expect(dialog.getByRole("heading", { name: "Edit Activity" })).toBeInTheDocument();
    await expect(dialog.getByRole("textbox", { name: "Title" })).toHaveValue("Visit the museum");
    await expect(dialog.getByRole("textbox", { name: "Notes" })).toHaveValue(
      "Permanent collection and the temporary photography exhibit."
    );
    await expect(dialog.getByLabelText("Start time")).toHaveValue("10:00");
    await expect(dialog.getByLabelText("End time")).toHaveValue("12:00");
    await expect(dialog.getByLabelText("Budget amount")).toHaveValue(25);
    await expect(dialog.getByRole("button", { name: "Delete activity" })).toBeInTheDocument();
    await expect(dialog.getByRole("button", { name: "Done" })).toBeInTheDocument();
  },
};

export const Validation: Story = {
  args: { payload: { activityId: activityWithDetails.id } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    const title = dialog.getByRole("textbox", { name: "Title" });

    await userEvent.clear(title);
    await userEvent.tab();
    await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Enter an activity title."));

    await userEvent.type(title, "Museum");
    await userEvent.tab();

    const budget = dialog.getByLabelText("Budget amount");
    await userEvent.click(budget);
    fireEvent.change(budget, { target: { value: "-5" } });
    await userEvent.tab();
    await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Enter zero or more."));
  },
};

export const SaveFailure: Story = {
  args: { payload: { dayId: populatedDay.id }, createResult: false },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    fireEvent.change(dialog.getByRole("textbox", { name: "Title" }), {
      target: { value: "New activity" },
    });
    await userEvent.click(dialog.getByRole("button", { name: "Add activity" }));
    await waitFor(() =>
      expect(dialog.getByRole("alert")).toHaveTextContent("Could not save the activity. Please try again.")
    );
  },
};

export const MoveToDay: Story = {
  args: { payload: { activityId: activityWithDetails.id } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await userEvent.click(dialog.getByRole("combobox", { name: /Change Day/i }));
    await userEvent.click(await within(document.body).findByRole("option", { name: /Dec 08/ }));
    await waitFor(() =>
      expect(dialog.getByRole("combobox", { name: /Change Day/i })).toHaveTextContent("Dec 08")
    );
  },
};

export const DeleteConfirmation: Story = {
  args: { payload: { activityId: activityWithDetails.id } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await userEvent.click(dialog.getByRole("button", { name: "Delete activity" }));
    const confirmation = within(await within(document.body).findByRole("alertdialog", { name: "Delete" }));
    await expect(confirmation.getByText("Delete this activity? This cannot be undone.")).toBeInTheDocument();
    await userEvent.click(confirmation.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument());
  },
};

export const LongContent: Story = {
  args: {
    initialDays: [{ ...populatedDay, activities: [longActivity] }],
    payload: { activityId: longActivity.id },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await expect(dialog.getByRole("textbox", { name: "Title" })).toHaveValue(longActivity.title);
    await expect(dialog.getByRole("textbox", { name: "Notes" })).toHaveValue(
      "Meet the guide at the main square. The walk covers the old town, the cathedral and the riverside promenade, with stops for photographs and local stories. Bring comfortable shoes and water."
    );
    await expect(dialog.getByLabelText("Budget amount")).toHaveValue(1234.56);
  },
};
