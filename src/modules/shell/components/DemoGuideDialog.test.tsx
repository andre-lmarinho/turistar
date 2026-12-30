import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DemoGuideDialog } from "./DemoGuideDialog";

describe("DemoGuideDialog", () => {
  it("closes when the user clicks Got it", () => {
    render(<DemoGuideDialog />);

    fireEvent.click(screen.getByRole("button", { name: "Got it" }));

    expect(screen.queryByRole("button", { name: "Got it" })).toBeNull();
  });

  it("links to the source code", () => {
    render(<DemoGuideDialog />);

    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
      "href",
      "https://github.com/andre-lmarinho/turistar"
    );
  });
});
