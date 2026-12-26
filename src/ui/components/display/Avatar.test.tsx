import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Avatar } from "./Avatar";

it("shows the initial while there is no photo or when the photo fails", () => {
  const { container, rerender } = render(<Avatar displayName="ana" photoUrl={null} />);
  expect(screen.getByText("A")).toBeInTheDocument();
  rerender(<Avatar displayName="ana" photoUrl="https://photos.example.test/1.jpg" />);
  expect(screen.queryByText("A")).not.toBeInTheDocument();
  fireEvent.error(container.querySelector("img") as HTMLImageElement);
  expect(screen.getByText("A")).toBeInTheDocument();
});
