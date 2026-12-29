"use client";

import { useId, useImperativeHandle, useRef, type Ref } from "react";
import { describedBy, fieldBox, FieldFrame } from "./FieldError";
import { BackIcon } from "./icons";

interface Props {
  label: string;
  /** Any other value than one of the options, such as "", shows as an empty box. */
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  error?: string;
  /** The field, such as to move there with ref.current?.focus(). */
  ref?: Ref<HTMLElement>;
}

/** Opens the phone's own picker. */
export function SelectField({ label, value, onChange, options, error, ref }: Props) {
  const id = useId();
  const inner = useRef<HTMLSelectElement>(null);
  useImperativeHandle(ref, () => inner.current!);
  return (
    <FieldFrame id={id} label={label} error={error}>
      <span className="relative block">
        <select
          ref={inner}
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error)}
          // Each phone draws its own box and arrow. Without them, it looks like the other fields.
          className={`h-12 appearance-none pr-10 text-ellipsis ${fieldBox}`}
        >
          {/* Otherwise the first option looks chosen while nothing is. */}
          {!options.some((option) => option.value === value) && <option value={value} disabled hidden />}
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <BackIcon className="pointer-events-none absolute top-3.5 right-3 size-5 -rotate-90 text-muted" />
      </span>
    </FieldFrame>
  );
}
