import { useSyncExternalStore } from "react";

/** The browser's own bars also change the height, but by less than this many px. */
const SMALLEST = 150;
/** After a field loses the focus the keyboard needs a moment to go away, in ms. */
const LEAVING = 600;
/** The browser reports a rotation in several steps, all within this many ms. */
const TURNING = 1000;
/** The space between a field and the edge of the scroll area, in px. Above it is also the label. */
const ABOVE = 40;
const BELOW = 16;

/** What opens a keyboard. */
const FIELDS =
  "input:not([type=button], [type=checkbox], [type=color], [type=file], [type=radio], [type=range], [type=reset], [type=submit]), textarea, select, [contenteditable=true]";

interface Keyboard {
  open: boolean;
  height: number;
}

const CLOSED: Keyboard = { open: false, height: 0 };

let keyboard = CLOSED;
/** The height of the window without a keyboard, for this width. */
let full = 0;
let width = 0;
let shownHeight = 0;
let leaving: ReturnType<typeof setTimeout> | undefined;
let turning: ReturnType<typeof setTimeout> | undefined;

function focusedField(): HTMLElement | null {
  const active = document.activeElement;
  return active instanceof HTMLElement && active.matches(FIELDS) ? active : null;
}

/**
 * The keyboard is open when a field has the focus and much less of the window can be seen than before.
 * Safari, and Chrome on Android, lay the keyboard over the page: only the visual viewport gets smaller.
 * Other browsers, and some apps that show a website, make the whole window smaller.
 */
function update() {
  const viewport = window.visualViewport;
  // Zooming in also makes the visual viewport smaller, but not the part of the screen it has.
  const zoom = viewport?.scale ?? 1;
  const visible = viewport ? viewport.height * zoom : window.innerHeight;

  if (window.innerWidth !== width) {
    if (width > 0) {
      clearTimeout(turning);
      turning = setTimeout(() => (turning = undefined), TURNING);
    }
    width = window.innerWidth;
    full = 0;
  }
  const field = focusedField();
  full = turning || !(field || keyboard.open) ? window.innerHeight : Math.max(full, window.innerHeight);

  const height = Math.round(full - visible);
  // Tapping a button takes the focus from the field first. The button must not move away from the finger.
  const open = height > SMALLEST && (field !== null || keyboard.open);
  clearTimeout(leaving);
  if (open && !field) leaving = setTimeout(leave, LEAVING);

  if (!open) return show(CLOSED);
  const top = Math.abs(zoom - 1) < 0.01 ? Math.min(Math.max(viewport?.offsetTop ?? 0, 0), full - visible) : 0;
  show(height === keyboard.height ? keyboard : { open, height }, top, visible);
}

/** Without a field the window really is this small, as when two apps share the screen. */
function leave() {
  if (focusedField()) return;
  full = window.innerHeight;
  show(CLOSED);
}

/**
 * The part of the page that can be seen goes into CSS, not into React. So it is also right for the screens that
 * Next.js keeps in the page but hidden, and for the picture that a swipe back shows. Without a keyboard none of
 * this is set. Telegram's own height can include the keyboard or not: the layout takes the smaller of the two.
 *
 * - `data-keyboard` on <html>, for the Tailwind variant `in-data-keyboard:`.
 * - `--visible-top` and `--visible-height`: Safari moves the page up to show a field, so the top can be out of sight.
 * - `--visible-bottom`: how much of the page is covered at the bottom.
 */
function show(next: Keyboard, top = 0, visible = 0) {
  const { style, dataset } = document.documentElement;
  if (next.open) {
    dataset.keyboard = "";
    style.setProperty("--visible-top", `${top}px`);
    style.setProperty("--visible-height", `${visible}px`);
    style.setProperty("--visible-bottom", `${Math.max(0, window.innerHeight - top - visible)}px`);
  } else if (keyboard.open) {
    delete dataset.keyboard;
    for (const name of ["--visible-top", "--visible-height", "--visible-bottom"]) style.removeProperty(name);
  }
  const resized = visible !== shownHeight;
  shownHeight = visible;
  if (next !== keyboard) {
    keyboard = next;
    listeners.forEach((listener) => listener());
  }
  if (next.open && resized) showField();
}

/** Scrolls the field with the focus into the part that can be seen. Moves only its own scroll area. */
function showField() {
  const field = focusedField();
  let area = field?.parentElement;
  while (area && !/auto|scroll/.test(getComputedStyle(area).overflowY)) area = area.parentElement;
  if (!field || !area) return;
  const box = field.getBoundingClientRect();
  const { top, bottom } = area.getBoundingClientRect();
  // A sheet can reach below the keyboard.
  const covered = parseFloat(document.documentElement.style.getPropertyValue("--visible-bottom")) || 0;
  // A floating button gives the scroll area more padding, so the field stays above that too.
  const space = Math.max(BELOW, parseFloat(getComputedStyle(area).paddingBottom) || 0);
  const above = box.top - ABOVE - top;
  const below = box.bottom + space - Math.min(bottom, window.innerHeight - covered);
  // A field that does not fit shows its first lines.
  if (above < 0) area.scrollTop += above;
  else if (below > 0) area.scrollTop += Math.min(below, above);
}

/** From one field to the next the keyboard stays open, so the viewport reports nothing. */
function onFocus() {
  update();
  // Not during the tap itself, which would then end on another element.
  requestAnimationFrame(() => {
    if (keyboard.open) showField();
  });
}

const listeners = new Set<() => void>();
const NOTHING = () => {};

/** Keeps the CSS above up to date until the returned function is called. */
export function watchKeyboard(onChange: () => void = NOTHING): () => void {
  // Its own function, because the same one may watch twice.
  const listener = () => onChange();
  if (listeners.size === 0) {
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", update);
  }
  listeners.add(listener);
  update();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.visualViewport?.removeEventListener("resize", update);
    window.visualViewport?.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("focusout", update);
    clearTimeout(leaving);
    show(CLOSED);
  };
}

/** The phone's keyboard on the screen. ScreenLayout already makes room for it. */
export function useKeyboard(): { open: boolean; height: number } {
  return useSyncExternalStore(watchKeyboard, () => keyboard, () => CLOSED);
}
