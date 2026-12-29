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

/** Line breaks still get in: from pasting, and from the Enter key of keyboards that do not say which key it was. */
function removeLines(input: HTMLTextAreaElement, isEnter: boolean) {
  if (!input.value.includes("\n")) return;
  const after = input.value.slice(input.selectionEnd).replace(/\s*\n\s*/g, " ");
  const before = input.value
    .slice(0, input.selectionEnd)
    .replace(/^\s*\n\s*/, "")
    // Copied text often ends with a line break. It needs no space when nothing follows.
    .replace(/\s*\n\s*$/, isEnter || !after ? "" : " ")
    .replace(/\s*\n\s*/g, " ");
  // Written here and not by React, which would move the cursor to the end.
  input.value = before + after;
  input.setSelectionRange(before.length, before.length);
}

export function TextField({ label, value, onChange, error, help, placeholder, type = "text" }: Props) {
  const id = useId();
  const field = {
    id,
    value,
    placeholder,
    "aria-invalid": Boolean(error),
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
          // Names of goods and sales. The phone would offer the person's own name or address.
          autoComplete="off"
          onKeyDown={(event) => {
            // Enter also chooses a word in some keyboards. That one must go through.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
          }}
          onChange={(event) => {
            removeLines(event.target, (event.nativeEvent as InputEvent).inputType === "insertLineBreak");
            onChange(event.target.value);
          }}
          className={`field-sizing-content block min-h-12 resize-none py-[11px] leading-6 ${fieldBox}`}
        />
      )}
    </FieldFrame>
  );
}
