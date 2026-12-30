"use client";

import Link from "next/link";
import { useEffect, useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { Spinner } from "./Spinner";

const styles = {
  base: "flex min-h-12 w-full items-center justify-center rounded-button py-2.5 text-center font-semibold transition-colors",
  primary: "bg-primary text-white active:bg-primary/90 disabled:bg-neutral-bg disabled:text-neutral",
  secondary: "border-2 border-primary bg-white text-primary active:bg-primary-tint disabled:opacity-60",
};
type Variant = "primary" | "secondary";

/** How long further taps are ignored when `loading` does not follow, in ms. A finger needs longer for a second tap. */
const STARTING = 50;

// Next.js writes the value here, and leaves the code behind it out of a real build.
declare const process: { env: { NODE_ENV?: string } };

/** Two clicks this close together, in ms, are one person who is in a hurry. */
const HURRY = 300;

/**
 * Only while developing. Leaving out `loading` compiles and looks right, but ten taps then start ten requests.
 * A warning and not an error, because a button that only opens something may be tapped twice.
 */
function warn(button: HTMLElement, why: string) {
  console.warn(`Button "${button.textContent}": ${why}, but it has no "loading". If it sends something, pass loading={x.isPending}. If not, loading={false} hides this.`);
}

interface ButtonProps extends Omit<ComponentProps<"button">, "className"> {
  variant?: Variant;
  /**
   * Shows a spinner, and cannot be pressed again until it is false.
   * Pass false, not undefined, while nothing is sent: only then is there room for the spinner, and only then
   * are quick taps ignored until the spinner shows.
   */
  loading?: boolean;
  /** Before the text, 20 px. The spinner takes its place. */
  icon?: ReactNode;
}

export function Button({ variant = "primary", loading, icon, disabled, onClick, children, ...props }: ButtonProps) {
  /** The timer, from a tap until `loading` follows. */
  const starting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const canLoad = loading !== undefined;

  /** For the warning, which comes once for each button. */
  const clicks = useRef({ last: -Infinity, warned: false });

  function check(button: HTMLElement, result: unknown) {
    const { last, warned } = clicks.current;
    const now = performance.now();
    const why = result instanceof Promise ? "its onClick returns a promise" : now - last < HURRY && "it was clicked twice";
    if (why && !warned) warn(button, why);
    clicks.current = { last: now, warned: warned || Boolean(why) };
  }

  function started() {
    clearTimeout(starting.current);
    starting.current = undefined;
  }

  // From here "disabled" does the work, and a new tap counts as soon as the request is done.
  useEffect(() => {
    if (loading) started();
  }, [loading]);

  // `loading` arrives a moment after the tap: a request only reports itself in the next task, and then React
  // has to draw. More taps can already be waiting by then, and each would send again.
  function press(event: MouseEvent<HTMLButtonElement>) {
    if (starting.current) {
      // As if it was disabled: no submit, and nothing for the parents.
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (canLoad) starting.current = setTimeout(started, STARTING);
    const button = event.currentTarget;
    // The type says that nothing comes back, but an async function fits it too.
    const result: unknown = onClick?.(event);
    if (process.env.NODE_ENV !== "production" && !canLoad && onClick) check(button, result);
  }

  // Without an icon the spinner stands in the padding, so the text never moves or wraps when it appears.
  const padding = canLoad && !icon ? "px-9" : "px-4";
  return (
    <button
      type="button"
      {...props}
      onClick={press}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${styles.base} ${styles[variant]} ${padding}`}
    >
      {icon && <span className="mr-2 flex shrink-0 *:size-5">{loading ? <Spinner /> : icon}</span>}
      <span className="relative min-w-0 break-words">
        {loading && !icon && <span className="absolute inset-y-0 right-full mr-2 flex items-center"><Spinner /></span>}
        {children}
      </span>
    </button>
  );
}

export function ButtonLink({ variant = "primary", ...props }: Omit<ComponentProps<typeof Link>, "className"> & { variant?: Variant }) {
  return <Link {...props} className={`${styles.base} ${styles[variant]} px-4`} />;
}
