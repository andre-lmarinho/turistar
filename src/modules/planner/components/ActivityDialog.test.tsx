import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Activity, DayPlan } from "@/features/activity/types";

import { ActivityDialog } from "./ActivityDialog";

afterEach(() => vi.unstubAllGlobals());

const activity: Activity & { dayId: string } = {
  id: "activity-1",
  dayId: "2024-01-01",
  title: "Visit museum",
};

const days: DayPlan[] = [
  {
    id: "2024-01-01",
    label: "Day 1",
    activities: [activity],
  },
];

describe("ActivityDialog", () => {
  it.each(["Cancel", "Add activity"])("keeps a new activity local before clicking %s", (action) => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(
      <ActivityDialog
        isNew
        activity={{ ...activity, title: "" }}
        days={days}
        onSave={onSave}
        onClose={onClose}
      />
    );
    const title = screen.getByRole("textbox", { name: "Title" });
    expect(title).not.toHaveProperty("readOnly", true);
    fireEvent.change(title, { target: { value: "Museum" } });
    fireEvent.blur(title);
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: action }));
    expect(onClose).toHaveBeenCalledOnce();
    if (action === "Cancel") expect(onSave).not.toHaveBeenCalled();
    else expect(onSave).toHaveBeenCalledExactlyOnceWith({ title: "Museum" });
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
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Budget amount"), { target: { value: "25" } });
    const search = screen.getByRole("combobox", { name: "Search place" });
    fireEvent.input(search, { target: { value: "Muse" }, inputType: "insertText" });
    fireEvent.click(await screen.findByRole("option", { name: /Museum/ }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Museum",
          address: "Museum address",
          description: "Museum notes",
          budget: 25,
          latitude: 1,
          longitude: 2,
          imageUrl: "https://example.com/museum.jpg",
        })
      )
    );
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
      const onClose = vi.fn();
      render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
      const search = screen.getByRole("combobox", { name: "Search place" });
      fireEvent.input(search, { target: { value: "My query" }, inputType: "insertText" });
      fireEvent.click(await screen.findByRole("option", { name: /Selected Museum/ }));
      const title = screen.getByRole("textbox", { name: "Title" });
      expect(title).toHaveValue("Selected Museum");
      expect(screen.getByRole("combobox", { name: "Address" })).toHaveValue("Museum address");
      expect(onSave).not.toHaveBeenCalled();
      if (action === "Done") fireEvent.click(screen.getByRole("button", { name: "Done" }));
      else fireEvent.keyDown(title, { key: "Enter" });
      expect(onSave).toHaveBeenCalledExactlyOnceWith({
        title: "Selected Museum",
        address: "Museum address",
        latitude: 1,
        longitude: 2,
        placeId: "selected-museum",
      });
      expect(onClose).toHaveBeenCalledOnce();
      expect(detailsSignal?.aborted).toBe(true);
      await act(async () =>
        finishDetails(new Response(JSON.stringify({ details: { description: "Too late" } })))
      );
      expect(onSave).toHaveBeenCalledOnce();
      expect(screen.getByLabelText("Notes")).not.toHaveValue("Too late");
    }
  );

  it("does not save an unchanged draft when optional fields are absent", async () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onSave).not.toHaveBeenCalled();
  });

  it("submits synchronously on blur and does not submit again on Done", () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Updated" } });
    fireEvent.blur(title);
    expect(onSave).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("derives duration from the selected start and end times", () => {
    const onSave = vi.fn().mockReturnValue(true);
    render(
      <ActivityDialog
        activity={{ ...activity, startTime: "08:00", duration: 3, budget: 20 }}
        days={days}
        onSave={onSave}
        onClose={vi.fn()}
      />
    );
    const start = screen.getByLabelText("Start time");
    const end = screen.getByLabelText("End time");
    expect(end).toHaveValue("11:00");

    fireEvent.change(end, { target: { value: "11:30" } });
    expect(end).toHaveValue("11:30");
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.blur(end);
    expect(onSave).toHaveBeenLastCalledWith({ duration: 3.5 });

    fireEvent.change(end, { target: { value: "" } });
    fireEvent.blur(end);
    expect(end).toHaveValue("");
    expect(onSave).toHaveBeenLastCalledWith({ duration: 0 });
    expect(screen.getByLabelText("Budget amount")).toHaveValue(20);
    expect(start).toHaveValue("08:00");
  });

  it("moves the derived end time when the start changes and handles overnight ranges", () => {
    const onSave = vi.fn().mockReturnValue(true);
    render(
      <ActivityDialog
        activity={{ ...activity, startTime: "23:30", duration: 1.5 }}
        days={days}
        onSave={onSave}
        onClose={vi.fn()}
      />
    );
    const start = screen.getByLabelText("Start time");
    const end = screen.getByLabelText("End time");
    expect(end).toHaveValue("01:00");

    fireEvent.change(start, { target: { value: "23:45" } });
    expect(end).toHaveValue("01:15");
    fireEvent.blur(start);
    expect(onSave).toHaveBeenLastCalledWith({ startTime: "23:45" });

    fireEvent.change(end, { target: { value: "01:30" } });
    fireEvent.blur(end);
    expect(onSave).toHaveBeenLastCalledWith({ duration: 1.75 });
  });

  it("requires a start time before editing the end time", () => {
    render(<ActivityDialog activity={activity} days={days} onSave={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByLabelText("End time")).toBeDisabled();
    expect(screen.getByText("Choose a start time first.")).toBeInTheDocument();
  });

  it("updates and clears budget without affecting the time range", () => {
    const onSave = vi.fn().mockReturnValue(true);
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={vi.fn()} />);
    const budget = screen.getByLabelText("Budget amount");
    fireEvent.change(budget, { target: { value: "0.5" } });
    expect(budget).toHaveValue(0.5);
    fireEvent.blur(budget);
    expect(onSave).toHaveBeenLastCalledWith({ budget: 0.5 });

    fireEvent.change(budget, { target: { value: "" } });
    fireEvent.blur(budget);
    expect(onSave).toHaveBeenLastCalledWith({ budget: 0 });
  });

  it("discards uncommitted edits on Cancel", () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Discard me" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByLabelText("Notes")).toHaveValue("");
  });

  it("reverts to the last submitted draft on Escape", async () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Confirmed" } });
    fireEvent.blur(title);
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    fireEvent.change(title, { target: { value: "Discard me" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(title).toHaveValue("Confirmed"));
    expect(onSave).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps an existing photo when saving other activity changes", () => {
    const onSave = vi.fn().mockReturnValue(true);
    render(
      <ActivityDialog
        activity={{ ...activity, imageUrl: "https://example.com/photo.jpg" }}
        days={days}
        onSave={onSave}
        onClose={vi.fn()}
      />
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Updated museum" },
    });
    fireEvent.blur(screen.getByRole("textbox", { name: "Title" }));
    expect(onSave).toHaveBeenCalledWith({ title: "Updated museum" });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("provides an accessible description", () => {
    render(<ActivityDialog activity={activity} days={days} onSave={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole("dialog", { name: "Edit Activity" })).toHaveAccessibleDescription(
      "Edit the selected activity title, day, schedule, location, notes, budget, and visual details."
    );
    expect(screen.getByRole("heading", { name: "Edit Activity" })).toHaveClass("sr-only");
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty("readOnly", false);
  });

  it("saves an edited title on blur and restores it with Escape", () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    const title = screen.getByRole("textbox", { name: "Title" });

    fireEvent.change(title, { target: { value: "Updated museum" } });
    fireEvent.keyDown(title, { key: "Escape" });
    expect(title).toHaveValue("Visit museum");
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.change(title, { target: { value: "Updated museum" } });
    fireEvent.blur(title);
    expect(onSave).toHaveBeenCalledWith({ title: "Updated museum" });
  });

  it("saves an edited title on Enter without closing the dialog", () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Updated museum" } });
    fireEvent.keyDown(title, { key: "Enter" });

    expect(onSave).toHaveBeenCalledWith({ title: "Updated museum" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("saves edited fields before closing with Done", async () => {
    const onSave = vi.fn().mockReturnValue(true);
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={vi.fn()} />);

    fireEvent.change(screen.getByRole("spinbutton", { name: "Budget amount" }), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ budget: 25 })));
    expect(onSave.mock.calls[0][0]).not.toHaveProperty("dayId");
    expect(onSave.mock.calls[0][0]).not.toHaveProperty("id");
  });

  it("explains an empty title and focuses it without discarding the draft", async () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    await waitFor(() => expect(screen.getAllByRole("button")[0]).toHaveFocus());
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an activity title");
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("rejects negative amounts before committing the activity", () => {
    const onSave = vi.fn().mockReturnValue(true);
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={vi.fn()} />);
    const budget = screen.getByLabelText("Budget amount");
    fireEvent.change(budget, { target: { value: "-5" } });
    fireEvent.blur(budget);
    expect(budget).toHaveValue(-5);
    expect(budget).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("greater than or equal to zero");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves a manually edited title with Enter without closing the dialog", () => {
    const onSave = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "My own title" } });
    fireEvent.keyDown(title, { key: "Enter" });
    expect(onSave).toHaveBeenCalledWith({ title: "My own title" });
    expect(onClose).not.toHaveBeenCalled();
  });
});

it("keeps rejected edits open and retries the same values on Done", () => {
  const onSave = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  const onClose = vi.fn();
  render(<ActivityDialog activity={activity} days={days} onSave={onSave} onClose={onClose} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Keep this draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Keep this draft");
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(onSave).toHaveBeenCalledTimes(2);
  expect(onSave).toHaveBeenLastCalledWith({ title: "Keep this draft" });
  expect(onClose).toHaveBeenCalledOnce();
});
