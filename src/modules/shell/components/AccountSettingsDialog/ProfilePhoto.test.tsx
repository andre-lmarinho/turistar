import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { beforeEach, expect, it, vi } from "vitest";
import { ProfilePhoto } from "./ProfilePhoto";

const mocks = vi.hoisted(() => ({ squarePhoto: vi.fn(), setPhoto: vi.fn(), refresh: vi.fn() }));
vi.mock("@/modules/shell/lib/encodePhoto", () => ({ squarePhoto: mocks.squarePhoto }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const file = new File(["photo"], "beach.jpg", { type: "image/jpeg" });

function choose() {
  fireEvent.change(screen.getByLabelText("Choose photo", { selector: "input" }), {
    target: { files: [file] },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mockTRPC({ "viewer.profile.setPhoto": mocks.setPhoto });
  mocks.setPhoto.mockResolvedValue(undefined);
  mocks.squarePhoto.mockResolvedValue("/9j/");
});

it("saves the photo as soon as it is chosen", async () => {
  render(<ProfilePhoto displayName="Ana" photoUrl={null} />);
  expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  choose();
  await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
  expect(mocks.squarePhoto).toHaveBeenCalledWith(file);
  expect(mocks.setPhoto.mock.calls[0][0]).toEqual({ image: "/9j/" });
  expect(screen.getByRole("status")).toHaveTextContent("Photo saved.");
});

it("removes the photo and keeps the focus in the row", async () => {
  render(<ProfilePhoto displayName="Ana" photoUrl="https://photos.example.test/ana.jpg" />);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(screen.getByRole("button", { name: "Change photo" })).toHaveFocus();
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Photo removed."));
  expect(mocks.setPhoto.mock.calls[0][0]).toEqual({ image: null });
});

it.each([
  [
    "is not a photo",
    () => mocks.squarePhoto.mockRejectedValue(new Error("no image")),
    "Unable to open this photo. Try a JPG or PNG.",
  ],
  [
    "cannot be saved",
    () => mocks.setPhoto.mockRejectedValue(new Error("offline")),
    "Unable to save the photo. Please try again.",
  ],
])("says when the file %s", async (_name, fail, message) => {
  fail();
  render(<ProfilePhoto displayName="Ana" photoUrl={null} />);
  choose();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(mocks.refresh).not.toHaveBeenCalled();
});
