import { afterEach, expect, it, vi } from "vitest";
import { fitPhoto, squarePhoto } from "./encodePhoto";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function photoOf(width: number, height: number) {
  const image = { width, height, close: vi.fn() };
  const drawImage = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(image));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: vi.fn(),
    drawImage,
  } as unknown as null);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,/9j/");
  return { image, drawImage };
}

it.each([
  ["a wide photo", 3000, 1000, [1000, 0, 1000, 1000]],
  ["a tall photo", 1000, 3000, [0, 1000, 1000, 1000]],
])("cuts the center square of %s", async (_name, width, height, square) => {
  const { image, drawImage } = photoOf(width, height);
  await expect(squarePhoto(new File([], "photo.png"))).resolves.toBe("/9j/");
  expect(drawImage).toHaveBeenCalledWith(image, ...square, 0, 0, 512, 512);
});

it.each([
  ["a wide photo", 3000, 1500, 800, 400],
  ["a tall photo", 1500, 3000, 400, 800],
  ["a small photo", 400, 300, 400, 300],
  ["a very thin photo", 5000, 1, 800, 1],
])("keeps all of %s within the size limit", async (_name, width, height, newWidth, newHeight) => {
  const { image, drawImage } = photoOf(width, height);
  await expect(fitPhoto(new File([], "photo.png"))).resolves.toBe("/9j/");
  expect(drawImage).toHaveBeenCalledWith(image, 0, 0, width, height, 0, 0, newWidth, newHeight);
});
