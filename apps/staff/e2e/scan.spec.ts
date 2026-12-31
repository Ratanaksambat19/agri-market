import type { Page } from "@playwright/test";
import { button, expect, slowDown, test } from "./fixtures";

test.use({ person: "dropoff-sen-sok", scenario: "day2" });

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

type Camera = "shows the code" | "sees nothing" | DOMException["name"];
interface CameraWindow {
  /** Everything the page got from the camera. */
  tracks: MediaStreamTrack[];
}

/** A camera that films a picture, or fails with this error. */
const useCamera = (page: Page, camera: Camera) =>
  page.addInitScript(([camera, code]) => {
    const here = Object.assign(window as unknown as CameraWindow, { tracks: [] as MediaStreamTrack[] });
    navigator.mediaDevices.getUserMedia = async () => {
      if (!["shows the code", "sees nothing"].includes(camera)) throw new DOMException("No camera", camera);
      const canvas = Object.assign(document.createElement("canvas"), { width: 480, height: 480 });
      const paper = canvas.getContext("2d")!;
      const square = 10;
      const draw = () => {
        paper.fillStyle = "#999";
        paper.fillRect(0, 0, 480, 480);
        if (camera === "sees nothing") return;
        code.forEach((line, y) =>
          [...line].forEach((one, x) => {
            paper.fillStyle = one === "#" ? "#000" : "#fff";
            paper.fillRect(120 + x * square, 120 + y * square, square, square);
          }),
        );
      };
      draw();
      setInterval(draw, 100);
      const stream = canvas.captureStream(10);
      here.tracks.push(...stream.getTracks());
      return stream;
    };
  }, [camera, CODE] as const);

/** "live" or "ended" for each time the camera was on. */
const cameras = (page: Page) => page.evaluate(() => (window as unknown as CameraWindow).tracks.map(({ readyState }) => readyState));

const sheet = (page: Page) => page.getByRole("dialog");
const number = (page: Page) => sheet(page).getByRole("textbox", { name: "Or type the order number" });
const openOrder = (page: Page) => sheet(page).getByRole("button", { name: "Open order" });
const PAGE = "/deliveries/SO-0032/sen_sok";

/** The button is on the pickup list. With a code, the address does what the camera would do. */
async function openSheet(page: Page, code?: string) {
  await page.goto(code ? `${PAGE}?scan=${code}` : PAGE);
  await button(page, /^Scan/).click();
}
const isAtOrder = (page: Page, order: string) => expect(page).toHaveURL(new RegExp(`/handover/sen_sok/${order}$`));

test("a code in front of the camera opens the order, and the camera goes off", async ({ page }) => {
  await useCamera(page, "shows the code");
  await openSheet(page);
  await isAtOrder(page, "0147");
  await expect(sheet(page)).toHaveCount(0);
  expect(await cameras(page)).toEqual(["ended"]);
  // The phone's back button finds the list, without the sheet.
  await page.goBack();
  await expect(page).toHaveURL(PAGE);
  await expect(button(page, /^Scan/)).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
});

for (const [name, close] of [
  ["Escape", (page: Page) => page.keyboard.press("Escape")],
  ["a tap outside", (page: Page) => page.touchscreen.tap(195, 40)],
  ["the back button", (page: Page) => page.goBack()],
] as const) {
  test(`the camera is off after ${name} closes the sheet`, async ({ page }) => {
    await useCamera(page, "sees nothing");
    await openSheet(page);
    await expect(sheet(page).getByRole("heading", { name: "Scan buyer code" })).toBeVisible();
    await expect.poll(() => cameras(page)).toEqual(["live"]);
    // A tap right after opening goes through the sheet on purpose.
    await page.waitForTimeout(500);
    await close(page);
    await expect(sheet(page)).toHaveCount(0);
    expect(await cameras(page)).toEqual(["ended"]);
    await expect(page).toHaveURL(PAGE);
  });
}

test("typing 147 and Enter opens order 0147", async ({ page }) => {
  await useCamera(page, "sees nothing");
  await openSheet(page);
  await expect.poll(() => cameras(page)).toEqual(["live"]);
  await expect(openOrder(page)).toBeDisabled();
  await number(page).click();
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.type("147");
  await page.keyboard.press("Enter");
  await isAtOrder(page, "0147");
  await expect(sheet(page)).toHaveCount(0);
  expect(await cameras(page)).toEqual(["ended"]);
});

test("a computer without a camera is ready for typing at once", async ({ page }) => {
  await useCamera(page, "NotFoundError");
  await openSheet(page);
  await expect(sheet(page)).toContainText("The camera is not available. Type the order number.");
  await expect(number(page)).toBeFocused();
  await expect(sheet(page).locator("video")).toHaveCount(0);
  // Without tapping the field first. The keyboard of an iPhone has no Enter for numbers, so there is a button too.
  await page.keyboard.type("0147");
  await openOrder(page).click();
  await isAtOrder(page, "0147");
});

test("a camera that is not allowed says what to do, and can be tried again", async ({ page }) => {
  await useCamera(page, "NotAllowedError");
  await openSheet(page);
  await expect(sheet(page).getByRole("alert")).toHaveText("Allow the camera in your browser settings, or type the order number");
  await useCameraNow(page);
  await button(page, "Scan again").click();
  await expect.poll(() => cameras(page)).toEqual(["live"]);
  await expect(sheet(page).getByRole("alert")).toHaveCount(0);
});

/** The person has allowed it in the settings. */
const useCameraNow = (page: Page) =>
  page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = document.createElement("canvas").captureStream();
      (window as unknown as CameraWindow).tracks.push(...stream.getTracks());
      return stream;
    };
  });

test("with the keyboard open the field and the button stay visible, and the camera is off", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.addInitScript(() => {
    const viewport = Object.assign(new EventTarget(), { covered: 0, offsetTop: 0, scale: 1 });
    Object.defineProperty(viewport, "height", { get: () => window.innerHeight - viewport.covered });
    Object.defineProperty(window, "visualViewport", { value: viewport });
  });
  const cover = (covered: number) =>
    page.evaluate((covered) => {
      Object.assign(window.visualViewport!, { covered }).dispatchEvent(new Event("resize"));
    }, covered);
  await useCamera(page, "sees nothing");
  await openSheet(page);
  await expect.poll(() => cameras(page)).toEqual(["live"]);
  await number(page).click();
  await cover(336);
  await expect.poll(() => cameras(page)).toEqual(["ended"]);
  await expect(sheet(page).locator("video")).toBeHidden();
  for (const part of [sheet(page).getByRole("heading"), number(page), openOrder(page)]) {
    const box = (await part.boundingBox())!;
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(740 - 336);
  }
  // The keyboard goes away, and the camera comes back.
  await number(page).blur();
  await cover(0);
  await expect.poll(() => cameras(page)).toEqual(["ended", "live"]);
});

test.describe("what a code can give", () => {
  test.use({ requestsFail: true });

  test("ready: the order opens", async ({ page }) => {
    await openSheet(page, "mock-pickup-0147");
    await isAtOrder(page, "0147");
  });

  for (const [result, code, text] of [
    ["WRONG_POINT", "mock-pickup-0129", /^This order is for .*Phnom$/],
    ["NOT_READY", "mock-pickup-0095", "The goods have not arrived yet"],
    ["PICKUP_FINISHED", "mock-pickup-0012", "Pickup has finished for this order"],
    ["CODE_NOT_FOUND", "https://example.com/menu", "Code not recognised. Try the order number"],
  ] as const) {
    test(result, async ({ page }) => {
      await openSheet(page, encodeURIComponent(code));
      await expect(sheet(page).getByRole("alert")).toHaveText(text);
      await expect(page).toHaveURL(new RegExp(PAGE));
      // The number still works from here.
      await number(page).fill("147");
      await openOrder(page).click();
      await isAtOrder(page, "0147");
    });
  }

  test("ALREADY_PAID, with the camera off, until Scan again", async ({ page }) => {
    await useCamera(page, "shows the code");
    await page.goto(PAGE);
    // Today everything of this order can be paid. The time is the one of the payment.
    for (const [path, data] of [["arrive", { saleNumber: "SO-0031", pointId: "sen_sok" }], ["pay", { orderNumber: "0147" }]] as const) {
      expect((await page.request.post(`/__mock/${path}`, { data })).ok()).toBe(true);
    }
    await button(page, /^Scan/).click();
    await expect(sheet(page).getByRole("alert")).toHaveText(/^Already paid and collected at 12:3\d$/);
    await expect(sheet(page).locator("video")).toHaveCount(0);
    expect(await cameras(page)).toEqual(["ended"]);
    await button(page, "Scan again").click();
    await expect.poll(async () => (await cameras(page)).length).toBe(2);
    await expect(sheet(page).getByRole("alert")).toHaveText(/^Already paid/);
    expect(await cameras(page)).toEqual(["ended", "ended"]);
  });

  test("no connection, or a broken server", async ({ page }) => {
    await page.route("**/scan", (route) => route.abort());
    await openSheet(page, "mock-pickup-0147");
    await expect(sheet(page).getByRole("alert")).toHaveText("The code was not checked. Check your connection, then scan again.");
    await page.unrouteAll();
    await page.route("**/scan", (route) => route.fulfill({ status: 500, body: "" }));
    await button(page, "Scan again").click();
    await expect(sheet(page).getByRole("alert")).toHaveText("The code could not be checked. Scan again, or type the order number.");
    await page.unrouteAll();
    await button(page, "Scan again").click();
    await isAtOrder(page, "0147");
  });
});

test("an answer that comes after the sheet has closed opens nothing", async ({ page }) => {
  await page.goto(`${PAGE}?scan=mock-pickup-0147`);
  await expect(button(page, /^Scan/)).toBeVisible();
  await slowDown(page, 1500);
  const answer = page.waitForResponse("**/scan");
  await button(page, /^Scan/).click();
  await expect(sheet(page).getByText("Checking the code")).toBeVisible();
  await page.keyboard.press("Escape");
  await answer;
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(new RegExp(PAGE));
});

test("someone who may not hand over has no scanner", async ({ page }) => {
  await page.goto("/deliveries/SO-0032/phnom_penh");
  await expect(page.getByRole("heading", { name: "You cannot open this page" })).toBeVisible();
  await expect(button(page, /^Scan/)).toHaveCount(0);
});

test("the camera library loads only when the scanner opens", async ({ page }) => {
  await useCamera(page, "sees nothing");
  const scripts: string[] = [];
  page.on("request", (request) => void (request.resourceType() === "script" && scripts.push(request.url())));
  await page.goto("/deliveries");
  await expect(button(page, "Scan buyer code")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const before = scripts.length;
  await button(page, "Scan buyer code").click();
  await expect.poll(() => scripts.length).toBe(before + 1);
});
