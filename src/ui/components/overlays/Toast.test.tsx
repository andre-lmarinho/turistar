import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Dialog, DialogContent, Toaster, toast } from "@/ui/components/overlays";

it("closes with Escape and leaves the dialog behind it open", async () => {
  const onOpenChange = vi.fn();
  render(
    <>
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>Form</DialogContent>
      </Dialog>
      <Toaster />
    </>
  );
  act(() => {
    toast.error("Could not save.");
  });

  const message = await screen.findByRole("dialog", { name: "Could not save." });
  act(() => message.focus());
  fireEvent.keyDown(message, { key: "Escape" });
  await waitFor(() => expect(message).not.toBeInTheDocument());
  expect(onOpenChange).not.toHaveBeenCalled();
});

it("closes with its close button", async () => {
  render(<Toaster />);
  act(() => {
    toast.error("Could not save.");
  });

  fireEvent.click(await screen.findByLabelText("Close"));
  await waitFor(() => expect(screen.queryByText("Could not save.")).not.toBeInTheDocument());
});
