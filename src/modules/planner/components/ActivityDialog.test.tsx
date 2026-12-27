import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseSelectOption } from "@tests/utils/select";
import { mockTRPC } from "@tests/utils/trpc";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Activity, DayPlan } from "@/features/activity/types";
import { fitPhoto } from "@/modules/shell/encodePhoto";
import { ActivityDialog, activityDialogHandle } from "./ActivityDialog";

vi.mock("@/modules/shell/encodePhoto", () => ({ fitPhoto: vi.fn() }));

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
  others = [] as Activity[],
  isNew = false,
  updateActivity = vi.fn(),
  createActivity = vi.fn(() => true),
  moveActivity = vi.fn(),
  deleteActivity = vi.fn(),
  isDemo = false,
} = {}) {
  render(
    <ActivityDialog
      ideas={[]}
      planId="plan-1"
      isDemo={isDemo}
      days={[
        { ...days[0], activities: [existing, ...others] },
        { id: "2024-01-02", label: "Day 2", activities: [] },
      ]}
      destCoords={null}
      destination="Rome"
      onActivityDay={vi.fn()}
      {...{ createActivity, updateActivity, moveActivity, deleteActivity }}
    />
  );
  act(() =>
    activityDialogHandle.openWithPayload(isNew ? { dayId: days[0].id } : { activityId: existing.id })
  );
}

describe("the photo of an activity", () => {
  const photo = "trips/a/b.jpg";
  const placePhoto = "https://commons.wikimedia.org/museum.jpg";
  const image = () => screen.getByRole("dialog").querySelector("img");

  it("shows the photo of the place, which a person can replace but not remove", () => {
    openEditor({ existing: { ...activity, imageUrl: placePhoto } });
    expect(image()).toHaveAttribute("src", placePhoto);
    expect(screen.getByRole("button", { name: "Change photo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("goes back to the photo of the place when a person removes theirs", async () => {
    const updateActivity = vi.fn();
    openEditor({ existing: { ...activity, imageUrl: placePhoto, photo }, updateActivity });
    expect(image()).toHaveAttribute("src", `https://photos.example.test/${photo}`);
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(updateActivity).toHaveBeenCalledWith(activity.id, { photo: "" }));
  });

  it("saves a chosen photo in the activity", async () => {
    vi.mocked(fitPhoto).mockResolvedValue("/9j/");
    const addPhoto = vi.fn().mockResolvedValue({ photo });
    mockTRPC({ "viewer.plan.addPhoto": addPhoto });
    const updateActivity = vi.fn();
    openEditor({ updateActivity });
    fireEvent.change(screen.getByLabelText("Choose photo", { selector: "input" }), {
      target: { files: [new File(["photo"], "beach.jpg")] },
    });
    await waitFor(() => expect(updateActivity).toHaveBeenCalledWith(activity.id, { photo }));
    expect(addPhoto.mock.calls[0][0]).toEqual({ planId: "plan-1", image: "/9j/" });
  });

  it("only shows the photo in the demo", () => {
    openEditor({ existing: { ...activity, imageUrl: placePhoto }, isDemo: true });
    expect(image()).toHaveAttribute("src", placePhoto);
    expect(screen.queryByRole("button", { name: "Change photo" })).not.toBeInTheDocument();
  });
});

describe("ActivityDialog", () => {
  it.each(["Cancel", "Add activity"])("keeps a new activity local before clicking %s", (action) => {
    const onSave = vi.fn().mockReturnValue(true);

    openEditor({ isNew: true, createActivity: onSave });
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Museum" } });
    fireEvent.blur(title);
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: action }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    if (action === "Cancel") expect(onSave).not.toHaveBeenCalled();
    else
      expect(onSave).toHaveBeenCalledExactlyOnceWith(
        days[0].id,
        expect.objectContaining({ title: "Museum" }),
        undefined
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
                    address: "Museum address",
                    description: "Museum notes",
                    imageUrl: "https://example.com/museum.jpg",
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

  it("does not keep the photo of the place that was there before", async () => {
    const place = { name: "Mocotó", formatted: "Avenida Nossa Senhora do Loreto", latitude: 1, longitude: 2 };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => Response.json(url.includes("details") ? {} : { results: [place] }))
    );
    const onSave = vi.fn().mockReturnValue(true);
    openEditor({ existing: { ...activity, imageUrl: "/museum.jpg" }, updateActivity: onSave });
    const search = screen.getByRole("combobox", { name: "Where" });
    fireEvent.input(search, { target: { value: "Moco" }, inputType: "insertText" });
    fireEvent.click(await screen.findByRole("option", { name: /Mocotó/ }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(activity.id, expect.objectContaining({ imageUrl: "" }))
    );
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
      });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(detailsSignal?.aborted).toBe(true);
      await act(async () => finishDetails(new Response(JSON.stringify({ description: "Too late" }))));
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

    await waitFor(() => expect(onSave).toHaveBeenCalledExactlyOnceWith(activity.id, { budget: 25 }));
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
});

it.each(["activity", "stay"])(
  "asks for another day when someone removes the day of a new %s",
  async (kind) => {
    const props = {
      ideas: [],
      planId: "plan-1",
      isDemo: false,
      destCoords: null,
      destination: "Rome",
      onActivityDay: vi.fn(),
      createActivity: vi.fn(() => true),
      updateActivity: vi.fn(),
      moveActivity: vi.fn(),
      deleteActivity: vi.fn(),
    };
    const nextDay = { ...days[0], id: "2024-01-02", activities: [] };
    const { rerender } = render(<ActivityDialog {...props} days={[days[0], nextDay]} />);
    act(() => activityDialogHandle.openWithPayload({ dayId: days[0].id }));
    if (kind === "stay") fireEvent.click(screen.getByRole("button", { name: "Lodging" }));
    const daySelect = screen.getByRole("combobox", {
      name: kind === "stay" ? "Check-in day" : /Change day/i,
    });
    expect(daySelect).toHaveTextContent("Jan 01");

    rerender(<ActivityDialog {...props} days={[nextDay]} />);
    expect(daySelect.textContent).toBe("");
    await chooseSelectOption(daySelect, "Tue, Jan 02");
    expect(daySelect).toHaveTextContent("Jan 02");
  }
);

it("creates on the chosen day without moving an activity", async () => {
  const createActivity = vi.fn(() => true),
    moveActivity = vi.fn();
  openEditor({ isNew: true, createActivity, moveActivity });
  const daySelect = screen.getByRole("combobox", { name: /Change day/i });
  fireEvent.click(daySelect);
  fireEvent.keyDown(await screen.findByRole("option", { name: /Jan.*2|2.*Jan/i }), { key: "Enter" });
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Walk" } });
  fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
  expect(createActivity).toHaveBeenCalledWith(
    "2024-01-02",
    expect.objectContaining({ title: "Walk" }),
    undefined
  );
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

it("closes when someone else deletes the open activity", () => {
  const actions = {
    createActivity: vi.fn(() => true),
    updateActivity: vi.fn(),
    moveActivity: vi.fn(),
    deleteActivity: vi.fn(),
  };
  const dialog = (plan: DayPlan[]) => (
    <ActivityDialog
      ideas={[]}
      planId="plan-1"
      isDemo={false}
      days={plan}
      destCoords={null}
      destination="Rome"
      onActivityDay={vi.fn()}
      {...actions}
    />
  );
  const { rerender } = render(dialog(days));
  act(() => activityDialogHandle.openWithPayload({ activityId: activity.id }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();

  rerender(dialog([{ ...days[0], activities: [] }]));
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

describe("a stay", () => {
  const hotel: Activity = { id: "hotel", title: "Hotel", nights: 1, startTime: "15:00", budget: 200 };

  it("comes with the dates of the whole trip, and saves what the person adds", () => {
    const createActivity = vi.fn(() => true);
    openEditor({ isNew: true, createActivity });
    fireEvent.click(screen.getByRole("button", { name: "Lodging" }));
    expect(screen.getByRole("combobox", { name: "Check-in day" })).toHaveTextContent("Mon, Jan 01");
    expect(screen.getByRole("combobox", { name: "Check-out day" })).toHaveTextContent("Tue, Jan 02");
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Hotel" } });
    fireEvent.change(screen.getByLabelText("Check-out time"), { target: { value: "11:00" } });
    fireEvent.change(screen.getByLabelText("Booking code"), { target: { value: "ABC123" } });
    fireEvent.click(screen.getByRole("button", { name: "Add lodging" }));
    expect(createActivity).toHaveBeenCalledExactlyOnceWith(
      days[0].id,
      {
        id: expect.any(String),
        title: "Hotel",
        nights: 1,
        checkOutTime: "11:00",
        bookingCode: "ABC123",
      },
      undefined
    );
  });

  it("leaves nothing behind when the person goes back to an activity", () => {
    const createActivity = vi.fn(() => true);
    openEditor({ isNew: true, createActivity });
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Park" } });
    fireEvent.click(screen.getByRole("button", { name: "Lodging" }));
    fireEvent.change(screen.getByLabelText("Booking code"), { target: { value: "ABC123" } });
    fireEvent.click(screen.getByRole("button", { name: "Activity" }));
    fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
    expect(createActivity).toHaveBeenCalledExactlyOnceWith(
      days[0].id,
      {
        id: expect.any(String),
        title: "Park",
      },
      undefined
    );
  });

  it("keeps the check-out when the check-in moves", async () => {
    const moveActivity = vi.fn();
    const updateActivity = vi.fn();
    openEditor({ existing: { ...hotel, nights: 2 }, moveActivity, updateActivity });
    expect(screen.queryByRole("button", { name: "Activity" })).not.toBeInTheDocument();
    await chooseSelectOption(screen.getByRole("combobox", { name: "Check-in day" }), "Tue, Jan 02");
    expect(moveActivity).toHaveBeenCalledWith("hotel", { toDayId: "2024-01-02" });
    expect(updateActivity).toHaveBeenCalledWith("hotel", { nights: 1 });
  });

  it("does not move the check-in when the rest cannot be saved", async () => {
    const moveActivity = vi.fn();
    openEditor({ existing: { ...hotel, nights: 2 }, moveActivity });
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "" } });
    await chooseSelectOption(screen.getByRole("combobox", { name: "Check-in day" }), "Tue, Jan 02");
    expect(moveActivity).not.toHaveBeenCalled();
    expect(screen.getByText("Enter an activity title.")).toBeInTheDocument();
  });
});

describe("a transport", () => {
  const pick = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  const museum: Activity = { id: "museum", title: "Museum", startTime: "14:00" };
  const flight: Activity = {
    id: "flight",
    title: "Porto → Rome",
    transport: "flight",
    address: "Porto",
    destination: "Rome",
    startTime: "09:00",
  };

  it("goes to the trip on the first day, takes its title from the route, and lands before what is later", () => {
    const createActivity = vi.fn(() => true);
    openEditor({ isNew: true, existing: museum, createActivity });
    pick("Transport");
    pick("Train");
    type("From", "Porto");
    type("Departure time", "09:30");
    type("Booking code", "ABC123");
    pick("Add transport");
    expect(createActivity).toHaveBeenCalledExactlyOnceWith(
      days[0].id,
      {
        id: expect.any(String),
        title: "Porto → Rome",
        transport: "train",
        address: "Porto",
        destination: "Rome",
        startTime: "09:30",
        bookingCode: "ABC123",
      },
      "museum"
    );
  });

  it("leaves nothing behind when the person goes back to an activity", () => {
    const createActivity = vi.fn(() => true);
    openEditor({ isNew: true, createActivity });
    pick("Transport");
    type("From", "Porto");
    pick("Activity");
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("");
    type("Title", "Park");
    pick("Add activity");
    expect(createActivity).toHaveBeenCalledExactlyOnceWith(
      days[0].id,
      { id: expect.any(String), title: "Park" },
      undefined
    );
  });

  it("keeps following the route after a phone keyboard leaves a space at the end", () => {
    const updateActivity = vi.fn();
    openEditor({ existing: flight, updateActivity });
    type("To", "Milan ");
    fireEvent.blur(screen.getByLabelText("To"));
    expect(updateActivity).toHaveBeenCalledExactlyOnceWith("flight", {
      title: "Porto → Milan",
      destination: "Milan",
    });
    type("To", "Turin");
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Porto → Turin");
  });

  it("stays on the day the person chose, and leaves from the trip on the last one", async () => {
    openEditor({ isNew: true });
    await chooseSelectOption(screen.getByRole("combobox", { name: /Change day/i }), "Tue, Jan 02");
    pick("Transport");
    expect(screen.getByRole("combobox", { name: /Change day/i })).toHaveTextContent("Tue, Jan 02");
    expect(screen.getByLabelText("From")).toHaveValue("Rome");
  });

  it("keeps a title that the person wrote", () => {
    openEditor({ existing: { ...flight, title: "Flight home" } });
    type("To", "Milan");
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Flight home");
  });

  it("moves to its place in the day only when a new time asks for it", () => {
    const moveActivity = vi.fn();
    openEditor({ existing: flight, others: [museum], moveActivity });
    const time = screen.getByLabelText("Departure time");
    fireEvent.change(time, { target: { value: "10:00" } });
    fireEvent.blur(time);
    expect(moveActivity).not.toHaveBeenCalled();
    fireEvent.change(time, { target: { value: "16:00" } });
    fireEvent.blur(time);
    expect(moveActivity).toHaveBeenCalledExactlyOnceWith("flight", {
      toDayId: days[0].id,
      beforeActivityId: undefined,
    });
  });
});
