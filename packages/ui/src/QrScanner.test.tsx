// @vitest-environment happy-dom
import { act, StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { QrScanner } from "./QrScanner";

// The camera and the drawing are not real here. e2e/ui-13-qr-scanner.spec.ts in the staff app reads a real video.
const decodeQR = vi.hoisted(() => vi.fn<() => string>());
vi.mock("qr/decode.js", () => ({ decodeQR }));

const onCode = vi.fn();
const onProblem = vi.fn();
const getUserMedia = vi.fn<(constraints: MediaStreamConstraints) => Promise<MediaStream>>();
let tracks: (EventTarget & { stop: () => void; readyState: string })[] = [];

function camera() {
  const track = Object.assign(new EventTarget(), { readyState: "live", stop: () => void (track.readyState = "ended") });
  tracks.push(track);
  return Object.assign(new MediaStream(), { getTracks: () => [track] }) as unknown as MediaStream;
}
// happy-dom has none of these, so there is nothing to spy on.
const define = (on: object, name: string, value: unknown) => Object.defineProperty(on, name, { value, configurable: true });
const setDevices = (devices: object | undefined) => define(navigator, "mediaDevices", devices);

const live = () => tracks.filter(({ readyState }) => readyState === "live").length;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const scanner = (active: boolean) =>
  show(<StrictMode><QrScanner active={active} onCode={onCode} onProblem={onProblem} /></StrictMode>);
function setHidden(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}

withPage();
beforeEach(() => {
  vi.useFakeTimers();
  tracks = [];
  decodeQR.mockReset().mockImplementation(() => {
    throw new Error("No code");
  });
  onCode.mockReset();
  onProblem.mockReset();
  getUserMedia.mockReset().mockImplementation(async () => camera());
  vi.stubGlobal("isSecureContext", true);
  setDevices({ getUserMedia });
  vi.spyOn(HTMLVideoElement.prototype, "play").mockResolvedValue(undefined);
  define(HTMLVideoElement.prototype, "videoWidth", 1280);
  define(HTMLVideoElement.prototype, "videoHeight", 720);
  define(HTMLVideoElement.prototype, "readyState", 4);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    { drawImage: () => {}, getImageData: () => ({}) } as unknown as RenderingContext & null,
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("asks once for the back camera, also in strict mode, and rests between two looks", async () => {
  scanner(true);
  await wait(1000);
  expect(getUserMedia).toHaveBeenCalledOnce();
  expect(getUserMedia.mock.calls[0][0]).toMatchObject({ audio: false, video: { facingMode: "environment" } });
  expect(decodeQR.mock.calls.length).toBeGreaterThan(3);
  expect(decodeQR.mock.calls.length).toBeLessThan(8);
  scanner(false);
  expect(live()).toBe(0);
});

it("reports a code once, and the next one after it was off", async () => {
  scanner(true);
  await wait(300);
  decodeQR.mockReturnValue("mock-pickup-0147");
  await wait(2000);
  expect(onCode.mock.calls).toEqual([["mock-pickup-0147"]]);
  expect(live()).toBe(0);
  // Coming back to the app is not a new scan.
  setHidden(true);
  setHidden(false);
  await wait(1000);
  expect(onCode).toHaveBeenCalledOnce();
  scanner(false);
  scanner(true);
  await wait(300);
  expect(onCode).toHaveBeenCalledTimes(2);
});

it("turns off in the background, and on again afterwards", async () => {
  scanner(true);
  await wait(300);
  setHidden(true);
  expect(live()).toBe(0);
  await wait(1000);
  setHidden(false);
  await wait(300);
  expect(tracks).toHaveLength(2);
  expect(live()).toBe(1);
  show(null);
  expect(live()).toBe(0);
});

it("never keeps a camera whose answer came too late", async () => {
  const answers: (() => void)[] = [];
  getUserMedia.mockImplementation(() => new Promise((resolve) => answers.push(() => resolve(camera()))));
  scanner(true);
  await wait(0);
  scanner(false);
  scanner(true);
  await wait(0);
  answers.forEach((answer) => answer());
  await wait(300);
  expect(tracks).toHaveLength(2);
  expect(tracks[0].readyState).toBe("ended");
  expect(live()).toBe(1);
  scanner(false);
  await wait(0);
  expect(live()).toBe(0);
  expect(onProblem).not.toHaveBeenCalled();
});

it("says that there is no camera in an app that has no way to ask for one", async () => {
  setDevices(undefined);
  scanner(true);
  await wait(300);
  expect(onProblem.mock.calls).toEqual([["no-camera"]]);
});

it("reports a refusal only while it is open", async () => {
  let refuse = () => {};
  getUserMedia.mockImplementation(() => new Promise((_resolve, reject) => {
    refuse = () => reject(new DOMException("", "NotAllowedError"));
  }));
  scanner(true);
  await wait(0);
  scanner(false);
  refuse();
  await wait(100);
  expect(onProblem).not.toHaveBeenCalled();
  scanner(true);
  await wait(0);
  refuse();
  await wait(100);
  expect(onProblem.mock.calls).toEqual([["denied"]]);
});
