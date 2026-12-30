import { readFile } from "node:fs/promises";
import type { Photo } from "@agri/api";
import { Hono } from "hono";
import { Failure } from "./errors";

// Stands in for the real file storage. An address here works without signing in, because <img> sends no token.
// The address is random, so it is also the same for every session.

const PATH = "/api/v1/mock-files";
const TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp"];
/** From SRS 12. */
const MAX_SIZE = 5 * 1024 * 1024;
/** Enough for a long test run. The oldest go first, so the server never fills its memory. */
const MAX_PHOTOS = 100;

const photos = new Map<string, { contentType: string; body: ArrayBuffer }>();

/** The sample photos have keys such as "products/cucumber". */
export const photoUrl = (photoKey: string | null) =>
  photoKey && (photoKey.startsWith("products/") ? `${PATH}/${photoKey}.webp` : `${PATH}/photos/${photoKey}`);

/** True for a photo that was uploaded. */
export const hasPhoto = (photoKey: string) => photos.has(photoKey);

/** A04 */
export async function savePhoto(file: unknown): Promise<Photo> {
  if (!(file instanceof Blob) || !TYPES.includes(file.type) || file.size === 0 || file.size > MAX_SIZE) {
    throw new Failure("INVALID_INPUT", { fields: ["file"] });
  }
  const photoKey = crypto.randomUUID();
  photos.set(photoKey, { contentType: file.type, body: await file.arrayBuffer() });
  if (photos.size > MAX_PHOTOS) photos.delete(photos.keys().next().value!);
  return { photoKey, photoUrl: photoUrl(photoKey)! };
}

export const photoFiles = new Hono()
  .get("/photos/:key", (c) => {
    const photo = photos.get(c.req.param("key"));
    if (!photo) throw new Failure("NOT_FOUND");
    return c.body(photo.body, 200, { "Content-Type": photo.contentType, "X-Content-Type-Options": "nosniff" });
  })
  .get("/products/:file{[a-z-]+\\.webp}", async (c) => {
    const file = await readFile(new URL(`../public/products/${c.req.param("file")}`, import.meta.url)).catch(() => null);
    if (!file) throw new Failure("NOT_FOUND");
    return c.body(file, 200, { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600" });
  });
