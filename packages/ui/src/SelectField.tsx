"use client";

import { useId } from "react";
import { describedBy, fieldBox, FieldFrame } from "./FieldError";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  error?: string;
}

/** Opens the phone's own picker. */
export function SelectField({ label, value, onChange, options, error }: Props) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} error={error}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy(id, error)}
        className={`h-12 ${fieldBox}`}
      >
        {/* Otherwise the first option looks chosen while nothing is. */}
        {!options.some((option) => option.value === value) && <option value={value} disabled hidden />}
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </FieldFrame>
  );
}
