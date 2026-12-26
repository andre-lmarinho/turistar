import { afterEach, expect, it, vi } from "vitest";
import { cropPhoto } from "./cropPhoto";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ["a wide photo", 3000, 1000, [1000, 0, 1000, 1000]],
  ["a tall photo", 1000, 3000, [0, 1000, 1000, 1000]],
])("cuts the center square of %s", async (_name, width, height, square) => {
  const image = { width, height, close: vi.fn() };
  const drawImage = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(image));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: vi.fn(),
    drawImage,
  } as unknown as null);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,/9j/");

  await expect(cropPhoto(new File([], "photo.png"))).resolves.toBe("/9j/");
  expect(drawImage).toHaveBeenCalledWith(image, ...square, 0, 0, 512, 512);
});
