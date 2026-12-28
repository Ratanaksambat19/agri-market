"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { describedBy, FieldError, fieldBox, FieldFrame } from "./FieldError";

/**
 * Keeps the digits, also Khmer ones. Null when there are none: "3 000៛" is 3000, and "" is null.
 * UI-2: a decimal point is dropped like any other character, so "2.5" becomes 25. Decide what it should do.
 */
export function parseNumber(text: string): number | null {
  const digits = text.replace(/[០-៩]/g, (digit) => String(digit.charCodeAt(0) - "០".charCodeAt(0))).replace(/\D/g, "");
  return digits === "" ? null : Number(digits);
}

interface Props {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  error?: string;
  /** After the number, such as "kg". */
  suffix?: string;
  max?: number;
  /** A small box for lists. The label is only for screen readers. */
  compact?: boolean;
}

export function NumberField({ label, value, onChange, error, suffix, max = Infinity, compact = false }: Props) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  // After drawing, because the text changes from 3,000 to 3000 on focus.
  useLayoutEffect(() => {
    if (focused) ref.current?.select();
  }, [focused]);

  const input = (
    <span className="flex items-center gap-2">
      <input
        ref={ref}
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value === null ? "" : focused ? String(value) : value.toLocaleString("en-US")}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // UI-2: after a Khmer digit the cursor jumps to the end, because the text in the box is not what was typed.
        onChange={(event) => {
          const next = parseNumber(event.target.value);
          onChange(next === null ? null : Math.min(next, max));
        }}
        aria-label={compact ? label : undefined}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy(id, error)}
        className={`tabular-nums ${fieldBox} ${compact ? "h-11 max-w-20 text-center" : "h-12"}`}
      />
      {suffix && <span className="shrink-0 text-muted">{suffix}</span>}
    </span>
  );

  if (!compact) return <FieldFrame id={id} label={label} error={error}>{input}</FieldFrame>;
  return (
    <div>
      {input}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}
