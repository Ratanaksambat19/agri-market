"use client";

import { useSyncExternalStore } from "react";
import { lastTick, onTick } from "./clock";

/**
 * The time, rounded down to `step`. The screen is only drawn again when that changes.
 * It is 0 on the server and in the first render of a page from the server, so both always match.
 */
export const useNow = (step = 1): number =>
  useSyncExternalStore(onTick, () => Math.floor(lastTick() / step) * step, () => 0);
