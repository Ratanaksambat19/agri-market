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
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const current = tabs.findIndex((tab) => tab.value === value);
    const next = (current + step + tabs.length) % tabs.length;
    onChange(tabs[next].value);
    event.currentTarget.querySelectorAll("button")[next].focus();
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex rounded-button bg-line p-1">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          tabIndex={tab.value === value ? 0 : -1}
          onClick={() => onChange(tab.value)}
          className="min-h-11 flex-1 rounded-lg px-2 text-[15px] font-semibold text-muted active:bg-white/60 aria-selected:bg-white aria-selected:text-ink aria-selected:shadow-sm"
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
