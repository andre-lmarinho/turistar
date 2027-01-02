import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { expect, it, vi } from "vitest";

import { PlannerTitle } from "./PlannerTitle";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

it("shows a name changed in the trip settings, and keeps its own edits", async () => {
  const update = vi.fn().mockResolvedValue(undefined);
  mockTRPC({ "viewer.plan.update": update });
  const { rerender } = render(<PlannerTitle planId="p" initialTitle="Rome" />);
  const title = screen.getByRole("textbox");

  rerender(<PlannerTitle planId="p" initialTitle="Rome with friends" />);
  expect(title).toHaveValue("Rome with friends");
  fireEvent.blur(title);
  expect(update).not.toHaveBeenCalled();

  fireEvent.change(title, { target: { value: "Rome again" } });
  fireEvent.blur(title);
  await waitFor(() => expect(update).toHaveBeenCalledWith({ planId: "p", title: "Rome again" }));
  rerender(<PlannerTitle planId="p" initialTitle="Rome with friends" />);
  expect(title).toHaveValue("Rome again");
});
