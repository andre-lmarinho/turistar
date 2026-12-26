import { fireEvent, screen } from "@testing-library/react";

export async function chooseSelectOption(trigger: HTMLElement, label: string) {
  fireEvent.click(trigger);
  fireEvent.keyDown(await screen.findByRole("option", { name: label }), { key: "Enter" });
}
