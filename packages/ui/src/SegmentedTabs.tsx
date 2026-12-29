"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore, type KeyboardEvent } from "react";

interface Props {
  /** For screen readers. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  tabs: { value: string; label: string }[];
}

/** Two or three views of one screen. */
export function SegmentedTabs({ label, value, onChange, tabs }: Props) {
  const chosen = tabs.findIndex((tab) => tab.value === value);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...event.currentTarget.querySelectorAll("button")];
    // Not from the chosen one: a tab in the address changes a little later, and keys can be faster.
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    const last = tabs.length - 1;
    const next = {
      ArrowRight: current === last ? 0 : current + 1,
      ArrowLeft: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(tabs[next].value);
    buttons[next].focus();
  }

  return (
    // Columns of a grid, because in a row the longest text takes the most room.
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="grid auto-cols-fr grid-flow-col rounded-button bg-line p-1">
      {tabs.map((tab, index) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          // The Tab key goes to one of them only, and never to none.
          tabIndex={index === Math.max(chosen, 0) ? 0 : -1}
          onClick={() => onChange(tab.value)}
          className="min-h-11 min-w-0 rounded-lg px-2 py-1 text-[15px] leading-6 break-words font-semibold text-muted active:bg-white/60 aria-selected:bg-white aria-selected:text-ink aria-selected:shadow-sm"
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** The last tab for each path and name. A back button goes to an address without the tab. */
const lastTabs = new Map<string, string>();

/** Call it when a person signs out without loading the page again, so the next one starts with the first tabs. */
export const forgetTabs = () => lastTabs.clear();

const noChanges = () => () => {};

/** Keeps the chosen tab in the address, such as ?tab=buyer. The first value is the normal one. */
export function useTabParam<const T extends string>(name: string, values: readonly [T, ...T[]]) {
  const params = useSearchParams();
  const key = `${usePathname()}?${name}`;
  const inAddress = values.find((each) => each === params.get(name));
  // The server remembers no tab, so the first render of a page from the server must not use one either.
  const last = useSyncExternalStore(noChanges, () => lastTabs.get(key), () => undefined);
  const value = inAddress ?? values.find((each) => each === last) ?? values[0];

  useEffect(() => {
    if (inAddress) lastTabs.set(key, inAddress);
  }, [key, inAddress]);

  function choose(next: string) {
    const changed = new URLSearchParams(params);
    changed.set(name, next);
    // Changes the address without a new page. Next.js passes it on to useSearchParams.
    window.history.replaceState(null, "", `?${changed}`);
  }

  return [value, choose] as const;
}
