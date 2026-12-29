// Makes the phone's back button or back gesture close the sheet that is on top, and not leave the screen.
//
// Each open sheet has an entry of its own in the browser's history, at the address of its screen. Going back
// takes that entry away. A sheet that closes in another way takes its entry away itself, so later the back
// button does not seem to do nothing. Next.js hears nothing about these entries: its screen stays the same.

/** In the state of an entry: how many sheets were open. */
const MARK = "agriSheets";
/** A step through the history takes a few ms. One that goes nowhere never reports back. */
const TRIP_LIMIT = 500;
/** By then a screen that was left has let go of its sheets. */
const LEAVE_TIME = 100;

export interface OpenSheet {
  /** Asks the sheet to close. It may stay open, such as while it is saving. */
  close: () => void;
  /**
   * Its screen was left. It closes even while it is saving, or it would still be open when the person comes back,
   * and nothing could close it.
   */
  leave: () => void;
  /** Set until the screen has let go of it. */
  left?: boolean;
}

/** The lowest one first. */
const sheets: OpenSheet[] = [];
/** The address all entries of open sheets have. */
let address = "";
/** How many there are, and how many of them the back button has just passed. */
let entries = 0;
let returnTo = 0;

type Change = [data: unknown, unused: string, url?: string | URL | null];
interface Trip {
  /** A replaced address, which also belongs on the entry where the trip ends. */
  replaced?: Change;
  /** A new screen took the place of a sheet's entry, this many steps above the end of the trip. */
  forward: number;
  /** On the way to that new screen. Changes wait, because the entry here is not theirs. */
  waiting?: (() => void)[];
}
/** Our own step through the history, which nobody else may hear about. */
let trip: Trip | null = null;
let limit: ReturnType<typeof setTimeout> | undefined;

let started = false;
let push: History["pushState"];
let replace: History["replaceState"];

const depth = () => Number(window.history.state?.[MARK] ?? 0);
const marked = (data: unknown, sheets: number) => ({ ...(data as object | null), [MARK]: sheets });
const isElsewhere = (url: Change[2]) => url != null && new URL(url, window.location.href).href !== window.location.href;

function go(steps: number, waiting?: Trip["waiting"]) {
  trip = { forward: 0, waiting };
  clearTimeout(limit);
  limit = setTimeout(arrive, TRIP_LIMIT, false);
  window.history.go(steps);
}

function arrive(moved: boolean) {
  const { replaced, forward, waiting } = trip!;
  clearTimeout(limit);
  trip = null;
  if (moved && forward) return go(forward, []);
  if (replaced) replace(marked(replaced[0], depth()), replaced[1], replaced[2]);
  // There was nowhere to go. This entry then counts as the screen's own.
  if (!moved && depth() > sheets.length) replace(marked(window.history.state, sheets.length), "");
  waiting?.forEach((change) => change());
  settle();
}

/** Makes the history fit the open sheets. */
function settle() {
  if (!started || trip) return;
  const steps = sheets.length - depth();
  // Rather an old entry than a new one: Chrome skips a page that adds entries without a tap.
  const known = Math.min(steps, returnTo - depth());
  returnTo = 0;
  if (steps < 0 || known > 0) return go(steps < 0 ? steps : known);
  for (let step = 0; step < steps; step++) push(marked(window.history.state, depth() + 1), "");
  address = window.location.href;
  entries = depth();
}

/** The app opens another screen while a sheet, or only its entry, is on top. */
function leave() {
  sheets.forEach((sheet) => (sheet.left = true));
  // A sheet that belongs to no screen stays open, and needs a new entry.
  setTimeout(settle, LEAVE_TIME);
}

function onPopState(event: PopStateEvent) {
  if (trip) {
    event.stopImmediatePropagation();
    return arrive(true);
  }
  // Perhaps an entry without its sheet, such as after going forward.
  if (sheets.length <= depth()) return settle();
  if (window.location.href !== address) return leave();
  event.stopImmediatePropagation();
  // The entries that this step left behind are still there, one or more steps forward.
  returnTo = entries;
  // One step closes one sheet, also when the browser skipped an entry.
  sheets.at(-1)!.close();
  // React has closed it by then, except when it stays open.
  setTimeout(settle);
}

/**
 * Each app calls this once, in its instrumentation-client.ts. There it hears about a step back before Next.js does.
 * Otherwise Next.js loads the old screen again, and forgets the new one that is on its way. Without it sheets work,
 * but the back button leaves the screen.
 */
export function watchBack() {
  if (started) return;
  started = true;
  push = window.history.pushState.bind(window.history);
  replace = window.history.replaceState.bind(window.history);

  // Next.js changes the address through these two, at a time that only it knows.
  window.history.pushState = (...change) => {
    if (trip?.waiting) return void trip.waiting.push(() => window.history.pushState(...change));
    const above = depth();
    if (above === 0 || !isElsewhere(change[2])) return push(...change);
    // The new screen takes the place of the sheet, so going back from it finds the screen below.
    replace(marked(change[0], 0), change[1], change[2]);
    if (trip) trip.forward = above;
    leave();
  };
  window.history.replaceState = (...change) => {
    if (trip?.waiting) return void trip.waiting.push(() => window.history.replaceState(...change));
    const elsewhere = isElsewhere(change[2]);
    const above = depth();
    replace(marked(change[0], above), change[1], change[2]);
    if (!trip && above > 0 && elsewhere) {
      leave();
      go(-above);
    }
    if (trip && !trip.forward) trip.replaced = change;
  };
  window.addEventListener("popstate", onPopState, { capture: true });
  settle();
}

/** Call it when a sheet opens. Returns a function for when it closes. */
export function addSheet(sheet: OpenSheet) {
  sheets.push(sheet);
  // Not at once: one sheet may close while the next one opens.
  queueMicrotask(settle);
  const hideButton = showBackButton(() => sheets.at(-1)?.close());
  return () => {
    sheets.splice(sheets.indexOf(sheet), 1);
    if (sheet.left) queueMicrotask(sheet.leave);
    queueMicrotask(settle);
    hideButton();
  };
}

type ShowBackButton = (onBack: () => void) => () => void;
let showBackButton: ShowBackButton = () => () => {};

/** For an app inside another one, such as Telegram, that has its own back button. An open sheet takes it over. */
export const setBackButton = (show: ShowBackButton) => {
  showBackButton = show;
};
