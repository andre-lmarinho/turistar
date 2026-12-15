import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Activity, DayPlan } from "@/features/activity/types";
import { ActivityDialog, activityDialogHandle } from "./ActivityDialog";

afterEach(() => vi.unstubAllGlobals());

const activity: Activity = {
  id: "activity-1",
  title: "Visit museum",
};

const days: DayPlan[] = [
  {
    id: "2024-01-01",
    label: "Day 1",
    activities: [activity],
  },
];

function openEditor({
  existing = activity,
  isNew = false,
  updateActivity = vi.fn(),
  createActivity = vi.fn(() => true),
  moveActivity = vi.fn(),
  deleteActivity = vi.fn(),
} = {}) {
  render(
    <ActivityDialog
      days={[
        { ...days[0], activities: [existing] },
        { id: "2024-01-02", label: "Day 2", activities: [] },
      ]}
      {...{ createActivity, updateActivity, moveActivity, deleteActivity }}
    />
  );
  act(() =>
    activityDialogHandle.openWithPayload(isNew ? { dayId: days[0].id } : { activityId: existing.id })
  );
}

describe("ActivityDialog", () => {
  it.each(["Cancel", "Add activity"])("keeps a new activity local before clicking %s", (action) => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ isNew: true, createActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });
    expect(title).not.toHaveProperty("readOnly", true);
    fireEvent.change(title, { target: { value: "Museum" } });
    fireEvent.blur(title);
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: action }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    if (action === "Cancel") expect(onSave).not.toHaveBeenCalled();
    else
      expect(onSave).toHaveBeenCalledExactlyOnceWith(
        days[0].id,
        expect.objectContaining({ title: "Museum" })
      );
  });
  it("commits place details together with the current draft, without saving again on blur", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (url: string) =>
          new Response(
            JSON.stringify(
              url.startsWith("/api/places/details")
                ? {
                    details: { formatted: "Museum address", description: "Museum notes" },
                    wikidataImageUrl: "https://example.com/museum.jpg",
                  }
                : {
                    results: [
                      {
                        placeId: "museum",
                        name: "Museum",
                        formatted: "Museum address",
                        latitude: 1,
                        longitude: 2,
                      },
                    ],
                  }
            )
          )
      )
    );
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({ updateActivity: onSave });
    fireEvent.change(screen.getByLabelText("Budget amount"), { target: { value: "25" } });
    const search = screen.getByRole("combobox", { name: "Where" });
    fireEvent.input(search, { target: { value: "Muse" }, inputType: "insertText" });
    fireEvent.click(await screen.findByRole("option", { name: /Museum/ }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        activity.id,
        expect.objectContaining({
          address: "Museum address",
          description: "Museum notes",
          budget: 25,
          latitude: 1,
          longitude: 2,
          imageUrl: "https://example.com/museum.jpg",
        })
      )
    );
    expect(onSave.mock.calls[0][1]).not.toHaveProperty("title");
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Visit museum");
    expect(screen.getByLabelText("Notes")).toHaveValue("Museum notes");
    fireEvent.blur(search);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  });

  it.each(["Done", "Enter"])(
    "saves selected place coordinates through %s without waiting for details",
    async (action) => {
      let finishDetails!: (response: Response) => void;
      let detailsSignal: AbortSignal | undefined;
      vi.stubGlobal(
        "fetch",
        vi.fn((url: string, options?: RequestInit) => {
          if (url.startsWith("/api/places/details")) {
            detailsSignal = options?.signal ?? undefined;
            return new Promise<Response>((resolve) => {
              finishDetails = resolve;
            });
          }
          return Promise.resolve(
            new Response(
              JSON.stringify({
                results: [
                  {
                    placeId: "selected-museum",
                    name: "Selected Museum, a long address",
                    formatted: "Museum address",
                    latitude: 1,
                    longitude: 2,
                  },
                ],
              })
            )
          );
        })
      );
      const onSave = vi.fn().mockReturnValue(true);

      openEditor({ updateActivity: onSave });
      const search = screen.getByRole("combobox", { name: "Where" });
      fireEvent.input(search, { target: { value: "My query" }, inputType: "insertText" });
      fireEvent.click(await screen.findByRole("option", { name: /Selected Museum/ }));
      const title = screen.getByRole("textbox", { name: "Title" });
      expect(title).toHaveValue("Visit museum");
      expect(search).toHaveValue("Museum address");
      expect(onSave).not.toHaveBeenCalled();
      if (action === "Done") fireEvent.click(screen.getByRole("button", { name: "Done" }));
      else fireEvent.keyDown(title, { key: "Enter" });
      expect(onSave).toHaveBeenCalledExactlyOnceWith(activity.id, {
        address: "Museum address",
        latitude: 1,
        longitude: 2,
        placeId: "selected-museum",
      });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(detailsSignal?.aborted).toBe(true);
      await act(async () =>
        finishDetails(new Response(JSON.stringify({ details: { description: "Too late" } })))
      );
      expect(onSave).toHaveBeenCalledOnce();
    }
  );

  it("does not save an unchanged draft when optional fields are absent", async () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(onSave).not.toHaveBeenCalled();
  });

  it("submits synchronously on blur and does not submit again on Done", () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Updated" } });
    fireEvent.blur(title);
    expect(onSave).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("derives duration from the selected start and end times", () => {
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({
      existing: { ...activity, startTime: "08:00", duration: 3, budget: 20 },
      updateActivity: onSave,
    });
    const start = screen.getByLabelText("Start time");
    const end = screen.getByLabelText("End time");
    expect(end).toHaveValue("11:00");

    fireEvent.change(end, { target: { value: "11:30" } });
    expect(end).toHaveValue("11:30");
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.blur(end);
    expect(onSave).toHaveBeenLastCalledWith(activity.id, { duration: 3.5 });

    fireEvent.change(end, { target: { value: "" } });
    fireEvent.blur(end);
    expect(end).toHaveValue("");
    expect(onSave).toHaveBeenLastCalledWith(activity.id, { duration: 0 });
    expect(screen.getByLabelText("Budget amount")).toHaveValue(20);
    expect(start).toHaveValue("08:00");
  });

  it("moves the derived end time when the start changes and handles overnight ranges", () => {
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({ existing: { ...activity, startTime: "23:30", duration: 1.5 }, updateActivity: onSave });
    const start = screen.getByLabelText("Start time");
    const end = screen.getByLabelText("End time");
    expect(end).toHaveValue("01:00");

    fireEvent.change(start, { target: { value: "23:45" } });
    expect(end).toHaveValue("01:15");
    fireEvent.blur(start);
    expect(onSave).toHaveBeenLastCalledWith(activity.id, { startTime: "23:45" });

    fireEvent.change(end, { target: { value: "01:30" } });
    fireEvent.blur(end);
    expect(onSave).toHaveBeenLastCalledWith(activity.id, { duration: 1.75 });
  });

  it("asks for the end time only once there is a start time", () => {
    openEditor({ updateActivity: vi.fn() });
    expect(screen.queryByLabelText("End time")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "10:00" } });
    expect(screen.getByLabelText("End time")).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "" } });
    expect(screen.queryByLabelText("End time")).not.toBeInTheDocument();
  });

  it("names a new activity after its place until the traveler writes a title or notes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const name = url.includes("Park") ? "Park" : "Museum";
        return Response.json({
          results: [
            { name, formatted: `${name} address`, description: `${name} info`, latitude: 1, longitude: 2 },
          ],
        });
      })
    );
    openEditor({ isNew: true });
    const where = screen.getByRole("combobox", { name: "Where" });
    const title = screen.getByRole("textbox", { name: "Title" });
    const notes = screen.getByLabelText("Notes");
    const pick = async (name: string) => {
      fireEvent.input(where, { target: { value: name }, inputType: "insertText" });
      fireEvent.click(await screen.findByRole("option", { name: new RegExp(name) }));
      await waitFor(() => expect(where).toHaveValue(`${name} address`));
    };

    await pick("Museum");
    expect(title).toHaveValue("Museum");
    await pick("Park");
    expect(title).toHaveValue("Park");
    expect(notes).toHaveValue("Park info");

    fireEvent.change(title, { target: { value: "Picnic" } });
    fireEvent.change(notes, { target: { value: "Bring a blanket" } });
    await pick("Museum");
    expect(title).toHaveValue("Picnic");
    expect(notes).toHaveValue("Bring a blanket");
  });

  it("updates and clears budget without affecting the time range", () => {
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({ updateActivity: onSave });
    const budget = screen.getByLabelText("Budget amount");
    fireEvent.change(budget, { target: { value: "0.5" } });
    expect(budget).toHaveValue(0.5);
    fireEvent.blur(budget);
    expect(onSave).toHaveBeenLastCalledWith(activity.id, { budget: 0.5 });

    fireEvent.change(budget, { target: { value: "" } });
    fireEvent.blur(budget);
    expect(onSave).toHaveBeenLastCalledWith(activity.id, { budget: 0 });
  });

  it("discards uncommitted edits on Cancel", () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Discard me" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("reverts to the last submitted draft on Escape", async () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Confirmed" } });
    fireEvent.blur(title);
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    fireEvent.change(title, { target: { value: "Discard me" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(title).toHaveValue("Confirmed"));
    expect(onSave).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("keeps an existing photo when saving other activity changes", () => {
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({
      existing: { ...activity, imageUrl: "https://example.com/photo.jpg" },
      updateActivity: onSave,
    });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Updated museum" },
    });
    fireEvent.blur(screen.getByRole("textbox", { name: "Title" }));
    expect(onSave).toHaveBeenCalledWith(activity.id, { title: "Updated museum" });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("provides an accessible description", () => {
    openEditor({ updateActivity: vi.fn() });

    expect(screen.getByRole("dialog", { name: "Edit Activity" })).toHaveAccessibleDescription(
      "Edit the selected activity title, day, schedule, location, notes, budget, and visual details."
    );
    expect(screen.getByRole("heading", { name: "Edit Activity" })).toHaveClass("sr-only");
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty("readOnly", false);
  });

  it("saves an edited title on blur and restores it with Escape", () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });

    fireEvent.change(title, { target: { value: "Updated museum" } });
    fireEvent.keyDown(title, { key: "Escape" });
    expect(title).toHaveValue("Visit museum");
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.change(title, { target: { value: "Updated museum" } });
    fireEvent.blur(title);
    expect(onSave).toHaveBeenCalledWith(activity.id, { title: "Updated museum" });
  });

  it("saves an edited title on Enter without closing the dialog", () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Updated museum" } });
    fireEvent.keyDown(title, { key: "Enter" });

    expect(onSave).toHaveBeenCalledWith(activity.id, { title: "Updated museum" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("saves edited fields before closing with Done", async () => {
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({ updateActivity: onSave });

    fireEvent.change(screen.getByRole("spinbutton", { name: "Budget amount" }), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(activity.id, expect.objectContaining({ budget: 25 }))
    );
    expect(onSave.mock.calls[0][1]).not.toHaveProperty("dayId");
    expect(onSave.mock.calls[0][1]).not.toHaveProperty("id");
  });

  it("explains an empty title and focuses it without discarding the draft", async () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an activity title");
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("rejects negative amounts before committing the activity", () => {
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({ updateActivity: onSave });
    const budget = screen.getByLabelText("Budget amount");
    fireEvent.change(budget, { target: { value: "-5" } });
    fireEvent.blur(budget);
    expect(budget).toHaveValue(-5);
    expect(budget).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("zero or more");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves a manually edited title with Enter without closing the dialog", () => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ updateActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "My own title" } });
    fireEvent.keyDown(title, { key: "Enter" });
    expect(onSave).toHaveBeenCalledWith(activity.id, { title: "My own title" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

it("keeps a rejected creation open and retries the same draft", () => {
  const onSave = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);

  openEditor({ isNew: true, createActivity: onSave });
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Keep this draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Keep this draft");
  fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
  expect(onSave).toHaveBeenCalledTimes(2);
  expect(onSave).toHaveBeenLastCalledWith(days[0].id, expect.objectContaining({ title: "Keep this draft" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("creates on the chosen day without moving an activity", async () => {
  const createActivity = vi.fn(() => true),
    moveActivity = vi.fn();
  openEditor({ isNew: true, createActivity, moveActivity });
  const daySelect = screen.getByRole("combobox", { name: /Change day/i });
  fireEvent.click(daySelect);
  fireEvent.keyDown(await screen.findByRole("option", { name: /Jan.*2|2.*Jan/i }), { key: "Enter" });
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Walk" } });
  fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
  expect(createActivity).toHaveBeenCalledWith("2024-01-02", expect.objectContaining({ title: "Walk" }));
  expect(moveActivity).not.toHaveBeenCalled();
});
it("moves and deletes the selected activity by ID", async () => {
  const moveActivity = vi.fn(),
    deleteActivity = vi.fn();
  openEditor({ moveActivity, deleteActivity });
  fireEvent.click(screen.getByRole("combobox", { name: /Change day/i }));
  fireEvent.keyDown(await screen.findByRole("option", { name: /Jan.*2|2.*Jan/i }), { key: "Enter" });
  expect(moveActivity).toHaveBeenCalledWith(activity.id, { toDayId: "2024-01-02" });
  fireEvent.click(screen.getByTestId("activity-delete-trigger"));
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(deleteActivity).toHaveBeenCalledWith(activity.id);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("vetoes a close request for an invalid edit and lets Cancel discard it", () => {
  const updateActivity = vi.fn();
  openEditor({ updateActivity });
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Enter an activity title");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(updateActivity).not.toHaveBeenCalled();
});
