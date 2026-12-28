import { expect, it, vi } from "vitest";
import { haptic, setHaptics } from "./haptics";

it("does nothing until an app connects it", () => {
  haptic();
  const play = vi.fn();
  setHaptics(play);
  haptic();
  haptic("success");
  expect(play.mock.calls).toEqual([["tap"], ["success"]]);
});
