"use client";

import { useId } from "react";
import { describedBy, fieldBox, FieldFrame } from "./FieldError";

interface Props {
  label: string;
  value: string;
  onChange: (text: string) => void;
  error?: string;
  help?: string;
  placeholder?: string;
  type?: "text" | "tel";
}

export function TextField({ label, value, onChange, error, help, placeholder, type = "text" }: Props) {
  const id = useId();
  const field = {
    id,
    value,
    placeholder,
    "aria-invalid": error !== undefined,
    "aria-describedby": describedBy(id, error, help),
  };
  return (
    <FieldFrame id={id} label={label} error={error} help={help}>
      {type === "tel" ? (
        <input {...field} type="tel" autoComplete="tel" onChange={(event) => onChange(event.target.value)} className={`h-12 ${fieldBox}`} />
      ) : (
        // One line of text, but Chrome cuts off the lower Khmer vowels in an <input>.
        <textarea
          {...field}
          rows={1}
          onKeyDown={(event) => {
            // Enter also chooses a word in some keyboards. That one must go through.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
          }}
          onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, " "))}
          className={`field-sizing-content block min-h-12 resize-none py-[11px] leading-6 ${fieldBox}`}
        />
      )}
    </FieldFrame>
  );
}
