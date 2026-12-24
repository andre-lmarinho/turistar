import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DemoGuideDialog } from "./DemoGuideDialog";

describe("DemoGuideDialog", () => {
  it("explains the hourly reset", () => {
    render(<DemoGuideDialog />);

    expect(
      screen.getByText("You can view, edit and create trips. All changes are automatically reset every hour.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Got it" })).toBeInTheDocument();
  });

  it("stays closed on the next page after the user clicks Got it", () => {
    const { unmount } = render(<DemoGuideDialog />);

    fireEvent.click(screen.getByRole("button", { name: "Got it" }));

    expect(screen.queryByRole("button", { name: "Got it" })).toBeNull();

    unmount();
    render(<DemoGuideDialog />);
    expect(screen.queryByRole("button", { name: "Got it" })).toBeNull();
  });
});
