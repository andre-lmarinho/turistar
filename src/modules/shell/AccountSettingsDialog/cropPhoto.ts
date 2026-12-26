import { PHOTO_SIZE } from "@/features/profile/types";

/**
 * Cuts the largest square from the center and returns it as a base64 JPEG.
 * The new file also leaves out what the camera wrote in the old one, such as the location.
 */
export async function cropPhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("cropPhoto: this browser has no 2D canvas");

  // JPEG has no transparency, and an empty pixel would turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  context.imageSmoothingQuality = "high";
  const left = (image.width - side) / 2;
  const top = (image.height - side) / 2;
  context.drawImage(image, left, top, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.85).replace(/^.*,/, "");
}
