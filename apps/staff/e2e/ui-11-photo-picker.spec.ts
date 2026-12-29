import type { Page } from "@playwright/test";
import { button, expect, test } from "./fixtures";

/**
 * What a phone adds to a photo: it was held upright (orientation 6, so the picture is stored on its side),
 * and taken in Phnom Penh. As in the Exif standard: a TIFF header, a list of two entries, and one of the place.
 */
function exif() {
  const tiff = Buffer.alloc(80);
  tiff.write("MM\0*", 0, "latin1");
  tiff.writeUInt32BE(8, 4);
  const entry = (at: number, tag: number, type: number, count: number, value: number, short = false) => {
    tiff.writeUInt16BE(tag, at);
    tiff.writeUInt16BE(type, at + 2);
    tiff.writeUInt32BE(count, at + 4);
    if (short) tiff.writeUInt16BE(value, at + 8);
    else tiff.writeUInt32BE(value, at + 8);
  };
  tiff.writeUInt16BE(2, 8);
  entry(10, 0x0112, 3, 1, 6, true); // Orientation.
  entry(22, 0x8825, 4, 1, 38); // Where the place begins.
  tiff.writeUInt16BE(1, 38);
  entry(40, 0x0002, 5, 3, 56); // Latitude: 11, 33 and 0.
  [11, 1, 33, 1, 0, 1].forEach((number, index) => tiff.writeUInt32BE(number, 56 + index * 4));
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const start = Buffer.from([0xff, 0xe1, 0, 0]);
  start.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([start, body]);
}

/** A photo with much detail, and a red square in the top left corner of the stored picture. */
async function draw(page: Page, width: number, height: number, type: "image/jpeg" | "image/png") {
  const base64 = await page.evaluate(async ({ width, height, type }) => {
    const [photo, noise] = [document.createElement("canvas"), document.createElement("canvas")];
    Object.assign(photo, { width, height });
    noise.width = noise.height = 128;
    const picture = photo.getContext("2d")!;
    if (type === "image/jpeg") {
      const dots = noise.getContext("2d")!;
      const data = dots.createImageData(128, 128);
      crypto.getRandomValues(data.data);
      for (let i = 3; i < data.data.length; i += 4) data.data[i] = 255;
      dots.putImageData(data, 0, 0);
      picture.fillStyle = picture.createPattern(noise, "repeat")!;
      picture.fillRect(0, 0, width, height);
    }
    picture.fillStyle = "red";
    picture.fillRect(0, 0, width / 4, width / 4);
    const blob = await new Promise<Blob>((resolve) => photo.toBlob((one) => resolve(one!), type, 1));
    const url = await new Promise<string>((resolve) => {
      const reader = Object.assign(new FileReader(), { onload: () => resolve(reader.result as string) });
      reader.readAsDataURL(blob);
    });
    return url.slice(url.indexOf(",") + 1);
  }, { width, height, type });
  return Buffer.from(base64, "base64");
}

/** The photo that a screen would send: its bytes, size and the colours of its corners. */
async function sent(page: Page) {
  const photo = page.getByAltText("Sent");
  await expect(photo).toBeVisible({ timeout: 15_000 });
  const { base64, ...rest } = await photo.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const picture = canvas.getContext("2d")!;
    picture.drawImage(image, 0, 0);
    const colour = (x: number, y: number) => [...picture.getImageData(x, y, 1, 1).data].slice(0, 3).map((one) => Math.round(one / 255)).join("");
    const request = new XMLHttpRequest();
    request.open("GET", image.src);
    request.responseType = "arraybuffer";
    await new Promise((resolve) => {
      request.onload = resolve;
      request.send();
    });
    let bytes = "";
    for (const one of new Uint8Array(request.response as ArrayBuffer)) bytes += String.fromCharCode(one);
    return { base64: btoa(bytes), width, height, left: colour(10, 10), right: colour(width - 10, 10) };
  });
  return { bytes: Buffer.from(base64, "base64"), ...rest };
}
const choose = (page: Page, name: string, buffer: Buffer, picker = 0) =>
  page.getByLabel("Choose a photo").nth(picker).setInputFiles({ name, mimeType: "", buffer });

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/ui/PhotoPicker");
  await expect(page.getByLabel("Choose a photo").first()).toBeAttached();
});

test("a large sideways photo becomes small and upright, without the place", async ({ page }) => {
  test.setTimeout(60_000); // Making the photo is slow.
  const plain = await draw(page, 4000, 3000, "image/jpeg");
  // After the first two bytes of the file.
  const photo = Buffer.concat([plain.subarray(0, 2), exif(), plain.subarray(2)]);
  expect(photo.length).toBeGreaterThan(12_000_000);
  expect(photo.includes("Exif")).toBe(true);
  await choose(page, "IMG_0001.jpg", photo);

  const { bytes, width, height, left, right } = await sent(page);
  expect([width, height]).toEqual([900, 1200]);
  // Turned once: the stored top left corner belongs in the top right.
  expect(right).toBe("100");
  expect(left).not.toBe("100");
  expect(bytes.length).toBeLessThan(1_000_000);
  expect(bytes.subarray(0, 3).toString("hex")).toBe("ffd8ff");
  expect(bytes.includes("Exif")).toBe(false);
});

test("the clear parts of a PNG become white, and a small photo keeps its size", async ({ page }) => {
  await choose(page, "logo.png", await draw(page, 200, 100, "image/png"));
  const { width, height, left, right } = await sent(page);
  expect([width, height, left, right]).toEqual([200, 100, "100", "111"]);
});

test("a photo that did not upload can be sent again, or chosen again", async ({ page }) => {
  const photo = await draw(page, 200, 100, "image/png");
  // The second one fails the first time.
  await choose(page, "logo.png", photo, 1);
  await button(page, "Try again").click();
  await expect(button(page, "Try again")).toHaveCount(0);
  await sent(page);
  // The third one always fails.
  for (let time = 0; time < 2; time++) {
    await choose(page, "logo.png", photo, 2);
    await expect(page.getByRole("status").filter({ hasText: "Loading" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" })).toBeVisible();
  }
});

test("a file that is not a photo asks for another one", async ({ page }) => {
  await choose(page, "IMG_0002.heic", Buffer.from("\0\0\0\x18ftypheic\0\0\0\0mif1heic", "latin1"));
  await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" })).toBeVisible();
  await expect(button(page, "Try again")).toHaveCount(0);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("alert").getByRole("button", { name: "Choose a photo" }).click()]);
  await chooser.setFiles({ name: "logo.png", mimeType: "image/png", buffer: await draw(page, 200, 100, "image/png") });
  await sent(page);
  await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" })).toHaveCount(0);
});
