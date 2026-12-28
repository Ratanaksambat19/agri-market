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
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-semibold">{label}</legend>
      <div className={`grid gap-2.5 ${columns === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-[52px] cursor-pointer items-center justify-center rounded-button border-2 border-line bg-white px-2 py-1.5 text-center font-semibold break-words active:bg-primary-tint has-checked:border-primary has-checked:bg-primary-tint has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            <span className="min-w-0">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
