import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { button, expect, test } from "./fixtures";

/** The code on the buyer's pickup screen for order 0147, one character for each square. */
const CODE = `
.......................
.#######..###..#######.
.#.....#.#..#..#.....#.
.#.###.#.#.###.#.###.#.
.#.###.#..#....#.###.#.
.#.###.#.####..#.###.#.
.#.....#.###...#.....#.
.#######.#.#.#.#######.
.........#.............
.##.#..##..###.###.##..
.#####...##..##.##.###.
..#.#####.#..#..#.#..#.
..###...##.#...#..#..#.
...#####...#.#......#..
.........#...#.##.#..#.
.#######.#########..#..
.#.....#........#...#..
.#.###.#..###.......##.
.#.###.#.##..#.#.#.#.#.
.#.###.#...#.######..#.
.#.....#.####.#..##....
.#######.#..#####.#.#..
.......................`.trim().split("\n");
const TOKEN = "mock-pickup-0147";
/** Its width on that screen, in px. */
const CODE_WIDTH = 208;

/** Chrome plays this file as its camera. Each worker has its own. */
const video = join(tmpdir(), `ui-13-camera-${process.pid}.y4m`);

/** A video of one picture: the code in the middle of a grey screen. Y4M is the picture without any compression. */
function film() {
  const [width, height] = [640, 480];
  const light = Buffer.alloc(width * height, 150);
  const square = CODE_WIDTH / CODE.length;
  for (let y = 0; y < CODE_WIDTH; y++) {
    for (let x = 0; x < CODE_WIDTH; x++) {
      const dark = CODE[Math.floor(y / square)][Math.floor(x / square)] === "#";
      light[((height - CODE_WIDTH) / 2 + y) * width + (width - CODE_WIDTH) / 2 + x] = dark ? 20 : 235;
    }
  }
  const frame = Buffer.concat([Buffer.from("FRAME\n"), light, Buffer.alloc((width * height) / 2, 128)]);
  return Buffer.concat([Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420\n`), frame, frame]);
}

test.use({
  // The second one says yes to the question about the camera, which a browser without a window cannot ask.
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${video}`] },
});
test.beforeAll(() => writeFileSync(video, film()));
test.afterAll(() => rmSync(video, { force: true }));

interface CameraWindow {
  /** Everything the page got from the camera. */
  tracks: MediaStreamTrack[];
  asked: MediaStreamConstraints[];
  /** While it is a function, the phone still asks for permission. */
  answer?: () => void;
  hold: boolean;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const here = Object.assign(window as unknown as CameraWindow, { tracks: [], asked: [], hold: false });
    if (!navigator.mediaDevices) return;
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      here.asked.push(constraints!);
      const stream = await ask(constraints);
      here.tracks.push(...stream.getTracks());
      if (here.hold) await new Promise<void>((resolve) => (here.answer = resolve));
      return stream;
    };
  });
});

const open = (page: Page) => page.goto("/dev/ui/QrScanner");
const results = (page: Page) => page.getByRole("list", { name: "Results" }).getByRole("listitem");
/** "live" or "ended" for each track so far. */
const tracks = (page: Page) => page.evaluate(() => (window as unknown as CameraWindow).tracks.map(({ readyState }) => readyState));
/** Presses the button and looks at the camera in the same moment. */
const pressAndLook = (page: Page, name: string) =>
  button(page, name).evaluate(async (one: HTMLElement) => {
    one.click();
    await new Promise(requestAnimationFrame);
    return (window as unknown as CameraWindow).tracks.map(({ readyState }) => readyState);
  });

/** Covers the camera, so nothing is found and the scanner stays on. */
const coverCamera = (page: Page) =>
  page.addInitScript(() => {
    CanvasRenderingContext2D.prototype.drawImage = () => {};
  });

test("reads the code of the buyer's screen once, and again after it was off", async ({ page }) => {
  const scripts: string[] = [];
  page.on("response", async (answer) => {
    if (answer.request().resourceType() === "script") scripts.push(await answer.text().catch(() => ""));
  });
  // A message of the library, which stays in a small build.
  const library = () => scripts.some((script) => script.includes("finder storage exhausted"));
  await open(page);
  await page.waitForLoadState("networkidle");
  expect(library()).toBe(false);

  await button(page, "Turn on").click();
  await expect(results(page)).toHaveText([`code ${TOKEN}`]);
  expect(library()).toBe(true);
  // It pauses, with the camera off.
  await page.waitForTimeout(800);
  await expect(results(page)).toHaveCount(1);
  expect(new Set(await tracks(page))).toEqual(new Set(["ended"]));

  await button(page, "Turn off").click();
  await button(page, "Turn on").click();
  await expect(results(page)).toHaveText([`code ${TOKEN}`, `code ${TOKEN}`]);
});

test("asks for the back camera, and plays inside the page", async ({ page }) => {
  await coverCamera(page);
  await open(page);
  await button(page, "Turn on").click();
  const video = page.locator("video").first();
  await expect.poll(() => video.evaluate((one: HTMLVideoElement) => !one.paused && one.videoWidth > 0)).toBe(true);
  expect(await video.evaluate((one: HTMLVideoElement) => [one.muted, one.playsInline])).toEqual([true, true]);
  // Once, also in React's strict mode, which `next dev` has.
  const asked = await page.evaluate(() => (window as unknown as CameraWindow).asked);
  expect(asked).toMatchObject([{ audio: false, video: { facingMode: "environment" } }]);
});

test("turns the camera off when it closes, in the background, and when the screen goes away", async ({ page }) => {
  await coverCamera(page);
  await page.goto("/dev/ui");
  await page.getByRole("link", { name: "QrScanner" }).click();
  await button(page, "Turn on").click();
  await expect.poll(() => tracks(page)).toEqual(["live"]);
  expect(await pressAndLook(page, "Turn off")).toEqual(["ended"]);

  await button(page, "Turn on").click();
  await expect.poll(() => tracks(page)).toEqual(["ended", "live"]);
  const goTo = (state: "hidden" | "visible") =>
    page.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
      Object.defineProperty(document, "hidden", { value: state === "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      return (window as unknown as CameraWindow).tracks.map(({ readyState }) => readyState);
    }, state);
  expect(await goTo("hidden")).toEqual(["ended", "ended"]);
  await goTo("visible");
  await expect.poll(() => tracks(page)).toEqual(["ended", "ended", "live"]);

  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/dev\/ui$/);
  await expect.poll(() => tracks(page)).toEqual(["ended", "ended", "ended"]);
  await expect(results(page)).toHaveCount(0);
});

test("turns the camera off when it closed while the phone was still asking", async ({ page }) => {
  await open(page);
  await page.evaluate(() => ((window as unknown as CameraWindow).hold = true));
  await button(page, "Turn on").click();
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as CameraWindow).answer)).toBe("function");
  await button(page, "Turn off").click();
  await page.evaluate(() => (window as unknown as CameraWindow).answer!());
  await expect.poll(() => tracks(page)).toEqual(["ended"]);
  await expect(results(page)).toHaveCount(0);
});

test.describe("reports each problem once", () => {
  for (const [name, error, problem] of [
    ["a camera that is not allowed", "NotAllowedError", "denied"],
    ["a phone without a camera", "NotFoundError", "no-camera"],
    ["a camera that is in use", "NotReadableError", "no-camera"],
  ]) {
    test(name, async ({ page }) => {
      await page.addInitScript((error) => {
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("", error));
      }, error);
      await open(page);
      await button(page, "Turn on").click();
      await expect(results(page)).toHaveText([`problem ${problem}`]);
    });
  }

  test("a camera that another app takes", async ({ page }) => {
    await coverCamera(page);
    await open(page);
    await button(page, "Turn on").click();
    await expect.poll(() => tracks(page)).toEqual(["live"]);
    await page.evaluate(() => (window as unknown as CameraWindow).tracks[0].dispatchEvent(new Event("ended")));
    await expect(results(page)).toHaveText(["problem no-camera"]);
    expect(await tracks(page)).toEqual(["ended"]);
  });

  test("a page without https", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, "isSecureContext", { value: false }));
    await open(page);
    await button(page, "Turn on").click();
    await expect(results(page)).toHaveText(["problem insecure"]);
    expect(await tracks(page)).toEqual([]);
  });
});
