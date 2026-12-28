"use client";

import { useSearchParams } from "next/navigation";
import type { KeyboardEvent } from "react";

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

/** Keeps the chosen tab in the address, such as ?tab=buyer. The first value is the normal one. */
export function useTabParam<const T extends string>(name: string, values: readonly [T, ...T[]]) {
  const params = useSearchParams();
  const value = values.find((each) => each === params.get(name)) ?? values[0];

  function choose(next: string) {
    const changed = new URLSearchParams(params);
    changed.set(name, next);
    // Changes the address without a new page. Next.js passes it on to useSearchParams.
    window.history.replaceState(null, "", `?${changed}`);
  }

  return [value, choose] as const;
}
