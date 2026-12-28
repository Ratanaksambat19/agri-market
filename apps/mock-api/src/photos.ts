import { readFile } from "node:fs/promises";
import type { UploadInput } from "@agri/api";
import { Hono } from "hono";
import { Failure } from "./errors";

// Stands in for the real file storage. An address here works without signing in, like a real storage link,
// because <img> and the upload send no token. The address is random, so it is also the same for every session.

const PATH = "/api/v1/mock-files/photos";
const TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp"] satisfies UploadInput["contentType"][];
/** From SRS 12. */
const MAX_SIZE = 5 * 1024 * 1024;
/** Enough for a long test run. The oldest go first, so the server never fills its memory. */
const MAX_PHOTOS = 100;

/** The body is null until the photo has been sent. */
const photos = new Map<string, { contentType: string; body: ArrayBuffer | null }>();

export const photoUrl = (photoKey: string) => `${PATH}/${photoKey}`;

/** True when the photo was really sent. */
export const hasPhoto = (photoKey: string) => Boolean(photos.get(photoKey)?.body);

/** Makes a place for one photo. */
export function createPhoto({ contentType, size }: UploadInput) {
  if (!TYPES.includes(contentType)) throw new Failure("INVALID_INPUT", { fields: ["contentType"] });
  if (!(size > 0 && size <= MAX_SIZE)) throw new Failure("INVALID_INPUT", { fields: ["size"] });
  const photoKey = crypto.randomUUID();
  photos.set(photoKey, { contentType, body: null });
  if (photos.size > MAX_PHOTOS) photos.delete(photos.keys().next().value!);
  return { photoKey, uploadUrl: photoUrl(photoKey) };
}

export const photoFiles = new Hono()
  .put("/photos/:key", async (c) => {
    const photo = photos.get(c.req.param("key"));
    if (!photo) throw new Failure("NOT_FOUND");
    if (c.req.header("Content-Type") !== photo.contentType) throw new Failure("INVALID_INPUT", { fields: ["Content-Type"] });
    const body = await c.req.arrayBuffer();
    if (body.byteLength === 0 || body.byteLength > MAX_SIZE) throw new Failure("INVALID_INPUT", { fields: ["size"] });
    photo.body = body;
    return c.body(null, 200);
  })
  .get("/photos/:key", (c) => {
    const photo = photos.get(c.req.param("key"));
    if (!photo?.body) throw new Failure("NOT_FOUND");
    return c.body(photo.body, 200, { "Content-Type": photo.contentType, "X-Content-Type-Options": "nosniff" });
  })
  .get("/products/:file{[a-z-]+\\.webp}", async (c) => {
    const file = await readFile(new URL(`../public/products/${c.req.param("file")}`, import.meta.url)).catch(() => null);
    if (!file) throw new Failure("NOT_FOUND");
    return c.body(file, 200, { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600" });
  });
