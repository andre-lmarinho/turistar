type Area = { left: number; top: number; width: number; height: number };

/** Draws an area of the image as a base64 JPEG, without what the camera wrote in the file, such as the location. */
function encode(image: ImageBitmap, area: Area, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("encodePhoto: this browser has no 2D canvas");

  // JPEG has no transparency, and an empty pixel would turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, area.left, area.top, area.width, area.height, 0, 0, width, height);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.8).replace(/^.*,/, "");
}

/** Cuts the largest square from the center. */
export async function squarePhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const area = {
    left: (image.width - side) / 2,
    top: (image.height - side) / 2,
    width: side,
    height: side,
  };
  // Larger than the app shows it today, so nobody has to upload it again.
  return encode(image, area, 512, 512);
}

// The most detailed photo of this size still fits the limit of the bucket.
const MAX_SIDE = 800;

/** Keeps the whole photo and makes a large one smaller. */
export async function fitPhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const { width, height } = image;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const size = (side: number) => Math.max(1, Math.round(side * scale));
  return encode(image, { left: 0, top: 0, width, height }, size(width), size(height));
}
