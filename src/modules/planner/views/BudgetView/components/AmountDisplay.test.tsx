import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { AmountDisplay } from "./AmountDisplay";

it("formats the amount and exposes its label to assistive technology", () => {
  render(<AmountDisplay value={1234.5} label="Amount" />);

  expect(screen.getByText("Amount: $1,234.50")).toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
