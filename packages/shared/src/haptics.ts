export type Haptic = "tap" | "success";

let play: (kind: Haptic) => void = () => {};

/** An app that can vibrate the phone connects it here once. Without it, haptic() does nothing. */
export function setHaptics(fn: (kind: Haptic) => void): void {
  play = fn;
}

/** A light vibration. */
export const haptic = (kind: Haptic = "tap") => play(kind);
