"use client";

import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { describedBy, FieldError, fieldBox, FieldFrame } from "./FieldError";

// 3,000 or 3.000 or 1.234.500: every group after the first has three digits, with the same sign between them.
const THOUSANDS = /^[1-9]\d{0,2}([.,])\d{3}(?:\1\d{3})*(?!\d)/;

/**
 * What stays in the box of something typed or pasted. Only whole numbers exist here, and turning 2.5 into 25
 * would be a mistake nobody sees. So this is the rule for a dot or a comma:
 *
 * - With three digits in every group after it, it separates thousands and goes away: "3,000" and "3.000៛" are 3000.
 * - Otherwise the number ends there. The sign stays, and digits after it do not appear: "2.5" becomes "2.", which is 2.
 *
 * Digits typed one by one never form a group, so after "3," the box stays at "3,". It always shows what counts.
 * Everything else that is not a digit goes away, and Khmer digits become 0-9.
 */
function tidy(typed: string): { text: string; cut: number } {
  const signs = typed.replace(/[០-៩]/g, (digit) => String(digit.charCodeAt(0) - "០".charCodeAt(0))).replace(/[^\d.,]/g, "");
  const number = (THOUSANDS.exec(signs) ?? /^\d*/.exec(signs)!)[0];
  const rest = signs.slice(number.length);
  return {
    text: number.replace(/\D/g, "").replace(/^0+(?=\d)/, "") + rest.slice(0, 1),
    // How many digits and signs were left out at the end.
    cut: Math.max(0, rest.length - 1),
  };
}

/** Null when there is no digit: "3 000៛" is 3000, "2.5" is 2, and "" is null. */
export function parseNumber(typed: string): number | null {
  const digits = tidy(typed).text.replace(/\D/g, "");
  return digits === "" ? null : Number(digits);
}

const atMost = (max: number, value: number | null) => (value === null ? null : Math.min(value, max));

interface Props {
  label: string;
  /** Whole numbers only. */
  value: number | null;
  onChange: (value: number | null) => void;
  error?: string;
  /** After the number, such as "kg". */
  suffix?: string;
  max?: number;
  /** A small box for lists. The label is only for screen readers. */
  compact?: boolean;
  /** Without commas, for a number that is a name, such as of an order. */
  plain?: boolean;
  /** The field, such as to move there with ref.current?.focus(). */
  ref?: Ref<HTMLElement>;
}

/** 80 px, less in a narrow row, but never narrower than the number itself. Large text would cut 45 to 4 otherwise. */
const fits =
  "supports-[field-sizing:content]:w-20 supports-[field-sizing:content]:max-w-none supports-[field-sizing:content]:min-w-min supports-[field-sizing:content]:[field-sizing:content]";

export function NumberField({ label, value, onChange, error, suffix, max = Number.MAX_SAFE_INTEGER, compact = false, plain = false, ref }: Props) {
  const id = useId();
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current!);
  // The text while someone types, such as "2.". Null when the field is not focused.
  const [typed, setTyped] = useState<string | null>(null);
  const focused = typed !== null;

  // After drawing, because the text changes from 3,000 to 3000 on focus.
  useLayoutEffect(() => {
    if (focused) inner.current?.select();
  }, [focused]);

  function change(input: HTMLInputElement, isComposing: boolean) {
    const next = parseNumber(input.value);
    // A keyboard that still builds a word would add it a second time if the text changed now.
    if (!isComposing) {
      const { text, cut } = tidy(input.value);
      const shown = next !== null && next > max ? String(max) : text;
      if (shown !== input.value) {
        // Written here and not by React, which would move the cursor to the end.
        const after = Math.max(0, input.value.length - (input.selectionEnd ?? input.value.length) - cut);
        const cursor = Math.max(0, shown.length - after);
        input.value = shown;
        input.setSelectionRange(cursor, cursor);
      }
    }
    setTyped(input.value);
    onChange(atMost(max, next));
  }

  let shown = value === null ? "" : plain ? String(value) : value.toLocaleString("en-US");
  // The screen can also set another value while someone types. Then that one shows.
  if (focused) shown = atMost(max, parseNumber(typed)) === value ? typed : String(value ?? "");

  const input = (
    <span className="flex items-center gap-2">
      <input
        ref={inner}
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={shown}
        onFocus={() => setTyped(String(value ?? ""))}
        onBlur={() => setTyped(null)}
        onChange={(event) => change(event.target, (event.nativeEvent as InputEvent).isComposing)}
        onCompositionEnd={(event) => change(event.currentTarget, false)}
        aria-label={compact ? label : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={[suffix && `${id}-suffix`, describedBy(id, error)].filter(Boolean).join(" ") || undefined}
        className={`tabular-nums ${fieldBox} ${compact ? `h-11 max-w-20 pr-1.5 pl-1.5 text-center ${fits}` : "h-12"}`}
      />
      {suffix && <span id={`${id}-suffix`} className="shrink-0 text-muted">{suffix}</span>}
    </span>
  );

  if (!compact) return <FieldFrame id={id} label={label} error={error}>{input}</FieldFrame>;
  return (
    <div>
      {input}
      {/* As wide as the box above, so a long error does not push the name out of a list row. */}
      {error && <div className="w-0 min-w-full"><FieldError id={`${id}-error`}>{error}</FieldError></div>}
    </div>
  );
}
