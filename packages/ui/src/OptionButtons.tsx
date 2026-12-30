"use client";

import { useId } from "react";

interface Props {
  label: string;
  /** Null while nothing is chosen. */
  value: string | null;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  columns: 2 | 3;
}

/** Large buttons where one can be chosen. They are radio buttons underneath. */
export function OptionButtons({ label, value, onChange, options, columns }: Props) {
  const name = useId();
  return (
    // Without "min-w-0" a long word makes a fieldset wider than the screen.
    <fieldset className="min-w-0">
      <legend className="mb-1.5 w-full text-[15px] font-semibold break-words">{label}</legend>
      <div className={`grid gap-2.5 ${columns === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {options.map((option) => (
          <label
            key={option.value}
            // The chosen one also has a thicker line, for people who do not see the colour.
            className="relative flex min-h-13 cursor-pointer items-center justify-center rounded-button border border-control bg-white px-2 py-1.5 text-center font-semibold active:bg-primary-tint has-checked:border-primary has-checked:bg-primary-tint has-checked:ring-1 has-checked:ring-primary has-checked:ring-inset has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              // As large as the button, so a screen reader marks all of it. Taps go to the label.
              className="pointer-events-none absolute inset-0 size-full opacity-0"
            />
            <span className="min-w-0 break-words">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
