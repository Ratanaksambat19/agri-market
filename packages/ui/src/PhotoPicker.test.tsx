// @vitest-environment happy-dom
import { setLocale } from "@agri/shared";
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, text, withPage } from "../test/render";
import { PhotoPicker } from "./PhotoPicker";

// happy-dom cannot read or draw photos. e2e/ui-11-photo-picker.spec.ts in the staff app does that with real ones.
let size: { width: number; height: number };
/** How many bytes the JPEG has at each quality. */
let bytes: (quality: number) => number;
const urls = new Set<string>();
const canvases: { width: number; height: number; drawn: unknown[][] }[] = [];
const onPick = vi.fn<(file: Blob) => Promise<void>>();

withPage();
beforeEach(() => {
  setLocale("en");
  onPick.mockReset().mockResolvedValue(undefined);
  size = { width: 4000, height: 3000 };
  bytes = () => 300_000;
  urls.clear();
  canvases.length = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation((file) => {
    const url = `blob:${urls.size}-${(file as File).name}`;
    urls.add(url);
    return url;
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => void urls.delete(url));
  vi.stubGlobal("Image", class {
    onload = () => {};
    onerror = () => {};
    naturalWidth = size.width;
    naturalHeight = size.height;
    set src(url: string) {
      queueMicrotask(() => (url.endsWith(".heic") ? this.onerror() : this.onload()));
    }
  });
  const create = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((name: string, ...rest) => {
    if (name !== "canvas") return create(name, ...rest);
    const drawn: unknown[][] = [];
    const canvas = {
      width: 0,
      height: 0,
      drawn,
      getContext: () => ({ fillRect: (...box: number[]) => drawn.push(box), drawImage: (_photo: unknown, ...box: number[]) => drawn.push(box) }),
      toBlob: (done: (blob: Blob) => void, type: string, quality: number) => done(new Blob([new Uint8Array(bytes(quality))], { type })),
    };
    canvases.push(canvas);
    return canvas as unknown as HTMLElement;
  });
});

afterEach(() => vi.restoreAllMocks());

const picker = () => show(<PhotoPicker photoUrl={null} onPick={onPick} />);
const input = () => document.querySelector("input")!;
const buttons = () => [...document.querySelectorAll("button")].map(({ textContent }) => textContent);
async function choose(name = "photo.jpg") {
  Object.defineProperty(input(), "files", { value: [new File(["x"], name)], configurable: true });
  await act(async () => void input().dispatchEvent(new Event("change", { bubbles: true })));
}

it("makes the longest side 1,200 px, on white, and leaves nothing in memory", async () => {
  picker();
  await choose();
  expect(canvases[0].drawn).toEqual([[0, 0, 1200, 900], [0, 0, 1200, 900]]);
  expect(onPick.mock.calls[0][0].type).toBe("image/jpeg");
  expect(urls.size).toBe(0);
  expect([canvases[0].width, canvases[0].height]).toEqual([0, 0]);
});

it("does not make a small photo larger", async () => {
  size = { width: 300, height: 500 };
  picker();
  await choose();
  expect(canvases[0].drawn[1]).toEqual([0, 0, 300, 500]);
});

it("lowers the quality until the photo is smaller than 1 MB", async () => {
  bytes = (quality) => quality * 1_600_000;
  picker();
  await choose();
  expect(onPick.mock.calls[0][0].size).toBe(800_000);
});

it("shows that it uploads, and takes no second photo until then", async () => {
  let finish = () => {};
  onPick.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
  picker();
  await choose();
  expect(document.querySelector("[role=status]")!.textContent).toBe("Loading");
  expect(input().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))).toBe(false);
  await choose("second.jpg");
  expect(onPick).toHaveBeenCalledOnce();
  await act(async () => finish());
  expect(document.querySelector("[role=status]")).toBeNull();
});

it("sends the same photo again after a failure", async () => {
  onPick.mockRejectedValueOnce(new Error("No connection"));
  picker();
  await choose();
  expect(text()).toContain("The photo was not sent");
  expect(buttons()).toEqual(["Try again"]);
  await act(async () => document.querySelector("button")!.click());
  expect(onPick.mock.calls[1][0]).toBe(onPick.mock.calls[0][0]);
  expect(document.querySelector("[role=alert]")).toBeNull();
});

it("asks for another photo when the browser cannot read this one", async () => {
  picker();
  await choose("photo.heic");
  expect(onPick).not.toHaveBeenCalled();
  expect(buttons()).toEqual(["Choose a photo"]);
  expect(urls.size).toBe(0);
  await choose();
  expect(onPick).toHaveBeenCalledOnce();
  expect(document.querySelector("[role=alert]")).toBeNull();
});

it("says what a tap does, and shows the photo once there is one", () => {
  picker();
  expect([text(), input().getAttribute("aria-label")]).toEqual(["Add a photo", "Add a photo"]);
  show(<PhotoPicker photoUrl="/carrot.jpg" onPick={onPick} />);
  expect(text()).toBe("Change photo");
  expect(document.querySelector("img")!.getAttribute("src")).toBe("/carrot.jpg");
});

it("says that it is busy from the choice until the upload ends, also after a failure", async () => {
  const events: string[] = [];
  onPick.mockImplementation(async () => void events.push("upload"));
  show(<PhotoPicker photoUrl={null} onPick={onPick} onBusy={(busy) => events.push(busy ? "busy" : "ready")} />);
  await choose();
  expect(events).toEqual(["busy", "upload", "ready"]);

  events.length = 0;
  await choose("photo.heic");
  expect(events).toEqual(["busy", "ready"]);
});
