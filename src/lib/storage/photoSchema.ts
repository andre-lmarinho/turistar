import { z } from "zod";

const MAX_PHOTO_BYTES = 512 * 1024;

/** A JPEG in base64. The bucket has the same limit. */
export const PhotoSchema = z.base64().max(Math.ceil(MAX_PHOTO_BYTES / 3) * 4);
