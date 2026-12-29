"use client";

import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import { t } from "@agri/shared";
import { CloseIcon } from "./icons";
import { addSheet } from "./sheetBack";
import { useSheetSwipe } from "./useSheetSwipe";

/** Longer than any closing animation. Then the sheet closes anyway, because while open it blocks the whole app. */
const CLOSE_LIMIT = 1000;

/** The second tap of a double tap would land on whatever the sheet puts under the finger, such as "Delete". */
const OPENING = 350;

/** A Spinner or a Skeleton never ends, so nothing may wait for one. */
const ends = (animation: Animation) => animation.effect?.getComputedTiming().endTime !== Infinity;

/** What had the focus when each sheet opened, and the sheet it was in. */
const openers = new WeakMap<HTMLDialogElement, { opener: HTMLElement; below: HTMLDialogElement | null }>();

/** For when the browser finds nothing to focus, such as when a sheet was opened from another one that is gone. */
function returnFocus(dialog: HTMLDialogElement) {
  // The browser takes the focus out of a closed dialog a little later.
  const isLost = () => document.activeElement === document.body || document.activeElement?.closest("dialog:not([open])");
  let sheet: HTMLDialogElement | null = dialog;
  while (sheet && isLost()) {
    const from = openers.get(sheet);
    // Each one counts once, because two sheets can open each other.
    openers.delete(sheet);
    from?.opener.focus({ preventScroll: true });
    sheet = from?.below ?? null;
  }
}

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Slides in from the right at full height, instead of up from the bottom. */
  drawer?: boolean;
  children: ReactNode;
}

/**
 * A bottom sheet or side drawer. It closes with a swipe down, a tap outside, Escape and the phone's back button.
 * router.back() while it is open closes only the sheet.
 * Its children exist only while it is open, so they start fresh each time. Keep what must stay in the screen.
 */
export function Sheet(props: Props) {
  return <SheetFrame {...props} />;
}

interface FrameProps extends Props {
  /** Stays below the content while it scrolls. */
  footer?: ReactNode;
  /** Nothing the person does closes the sheet. */
  locked?: boolean;
}

/** For ConfirmSheet. On the native dialog element, which keeps the focus inside. */
export function SheetFrame({ open, title, onClose, drawer = false, children, footer, locked = false }: FrameProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const limit = useRef<ReturnType<typeof setTimeout>>(undefined);
  const opening = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pressedOutside = useRef(false);
  const titleId = useId();
  // While it slides away, keep showing what was there, even if the reason for asking is gone. After that, and before
  // the first time, nothing: what is drawn also runs, such as a camera.
  const [last, setLast] = useState<Pick<FrameProps, "title" | "children" | "footer"> | null>(null);
  if (open && (last?.title !== title || last.children !== children || last.footer !== footer)) setLast({ title, children, footer });
  const shown = open ? { title, children, footer } : last;

  /** Every way to close comes here. */
  const close = () => {
    if (open && !locked) onClose();
  };
  const closeFromBack = useEffectEvent(close);
  const leave = useEffectEvent(() => {
    if (open) onClose();
  });
  useSheetSwipe(ref, { enabled: open && !drawer, isLocked: () => locked, onAway: close });

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    clearTimeout(limit.current);
    delete dialog.dataset.closing;
    dialog.style.transform = dialog.style.animation = "";
    if (!dialog.open) {
      const opener = document.activeElement;
      if (opener instanceof HTMLElement) openers.set(dialog, { opener, below: opener.closest("dialog") });
      dialog.showModal();
      // Not the first button or field, which could be "Delete", or open the keyboard.
      heading.current?.focus({ preventScroll: true });
    }
    // Fingers go through the sheet until then. Keys and screen readers do not need the wait.
    dialog.dataset.opening = "";
    opening.current = setTimeout(() => delete dialog.dataset.opening, OPENING);
    const removeSheet = addSheet({ close: () => closeFromBack(), leave: () => leave() });
    return () => {
      removeSheet();
      clearTimeout(opening.current);
      delete dialog.dataset.opening;
      dialog.dataset.closing = "";
      // A swipe turned the animations off. The one for closing goes on from where the finger left the sheet.
      dialog.style.animation = "";
      const finish = () => {
        // Opening again in the meantime removes the mark.
        if (!("closing" in dialog.dataset)) return;
        clearTimeout(limit.current);
        dialog.close();
        dialog.style.transform = "";
        returnFocus(dialog);
        setLast(null);
      };
      // Closes after the closing animation, or at once when there is none.
      const running = dialog.getAnimations({ subtree: true }).filter(ends);
      void Promise.allSettled(running.map((animation) => animation.finished)).then(finish);
      // A paused animation never finishes.
      limit.current = setTimeout(finish, CLOSE_LIMIT);
    };
  }, [open]);

  const scrolls = "min-h-0 overflow-y-auto overscroll-contain";
  const bottom = "pb-[calc(1.5rem+var(--safe-bottom))]";
  const name = (
    <h2 ref={heading} id={titleId} tabIndex={-1} className="min-w-0 text-[22px] leading-8 font-bold break-words outline-none">
      {shown?.title}
    </h2>
  );
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // While locked, Escape and Android's back button may not reach the dialog: a second press closes any dialog.
      {...{ closedby: locked ? "none" : undefined }}
      onCancel={(event) => {
        // A file field inside has an event of the same name.
        if (event.target !== ref.current) return;
        event.preventDefault();
        close();
      }}
      onClose={() => {
        // The browser closed it without asking.
        const dialog = ref.current;
        if (!open || !dialog) return;
        if (!locked) return onClose();
        dialog.style.animation = "none";
        dialog.showModal();
      }}
      // The dialog itself is only hit when the backdrop is tapped. A drag that ends there started somewhere else.
      onPointerDown={(event) => (pressedOutside.current = event.target === ref.current)}
      onClick={(event) => {
        if (pressedOutside.current && event.target === ref.current) close();
      }}
      // The screen behind has its own swipes.
      onTouchStart={(event) => event.stopPropagation()}
      // Older phones pass nothing on to the backdrop: no variables, so the colour is a plain value, and no "pointer-events".
      className={`text-ink backdrop:bg-[rgb(0_0_0/0.45)] data-closing:pointer-events-none data-opening:pointer-events-none data-opening:backdrop:pointer-events-none ${
        drawer ? "drawer" : "sheet mx-auto mt-auto mb-(--visible-bottom,0px) w-full max-w-[430px] overflow-hidden rounded-t-[20px] bg-white"
      }`}
    >
      {!shown ? null : drawer ? (
        <div
          className={`ml-auto flex h-full w-[min(80%,320px)] flex-col gap-3 bg-white px-4 pt-[calc(0.5rem+var(--safe-top))] ${scrolls} ${bottom}`}
        >
          <div className="flex items-center justify-between">
            {name}
            <button
              type="button"
              aria-label={t("common.close")}
              onClick={close}
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-button text-muted"
            >
              <CloseIcon />
            </button>
          </div>
          {shown.children}
        </div>
      ) : (
        // While the keyboard is open, useKeyboard says how much of the page can still be seen.
        <div className="flex max-h-[min(85dvh,var(--visible-height,100dvh)-var(--safe-top))] flex-col">
          <header className="shrink-0 touch-none px-4 pb-1">
            {/* The grip. It is also the way to close for screen readers. */}
            <button
              type="button"
              aria-label={t("common.close")}
              disabled={locked}
              onClick={close}
              className="group relative mx-auto -mb-5 flex h-11 w-20 justify-center pt-2.5"
            >
              <span className="h-1 w-9 rounded-full bg-control/60 group-active:bg-control" />
            </button>
            {name}
          </header>
          <div className={`flex flex-col gap-3 px-4 pt-2 ${scrolls} ${shown.footer ? "pb-4" : bottom}`}>{shown.children}</div>
          {shown.footer && <div className={`shrink-0 border-t border-line px-4 pt-3 ${bottom}`}>{shown.footer}</div>}
        </div>
      )}
    </dialog>
  );
}
