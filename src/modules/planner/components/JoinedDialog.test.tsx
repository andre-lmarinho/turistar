import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { JoinedDialog } from "./JoinedDialog";

const replace = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

it("welcomes the person once: closing it also clears the address", async () => {
  render(<JoinedDialog planId="plan-1" title="Rome" />);
  expect(screen.getByRole("dialog", { name: "You are in the trip!" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "See the itinerary" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(replace).toHaveBeenCalledExactlyOnceWith("/p/plan-1");
});
