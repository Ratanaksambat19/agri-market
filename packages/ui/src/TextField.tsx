"use client";

import { useId, useImperativeHandle, useLayoutEffect, useRef, type Ref, type RefObject } from "react";
import { describedBy, fieldBox, FieldFrame } from "./FieldError";

interface Props {
  label: string;
  value: string;
  onChange: (text: string) => void;
  error?: string;
  help?: string;
  placeholder?: string;
  /** The last two are for signing in, so the phone can fill in what it saved. */
  type?: "text" | "tel" | "username" | "password";
  /** The field, such as to move there with ref.current?.focus(). */
  ref?: Ref<HTMLElement>;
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

/** Older phones do not know "field-sizing", and would show only the first line of a long text. */
function useHeight(ref: RefObject<HTMLElement | null>, value: string) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (box?.tagName !== "TEXTAREA" || CSS.supports("field-sizing", "content")) return;
    let width = 0;
    const fit = () => {
      width = box.clientWidth;
      box.style.height = "auto";
      box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
    };
    fit();
    // Also when the phone turns, or a screen or sheet that was hidden is shown.
    const observer = new ResizeObserver(() => {
      if (box.clientWidth !== width) fit();
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [ref, value]);
}

/** Everything but ordinary text. Khmer is not used in these, so an <input> cuts nothing off. */
const INPUTS = {
  tel: { type: "tel", autoComplete: "tel" },
  username: { type: "text", autoComplete: "username", autoCapitalize: "none", autoCorrect: "off", spellCheck: false },
  password: { type: "password", autoComplete: "current-password" },
} as const;

export function TextField({ label, value, onChange, error, help, placeholder, type = "text", ref }: Props) {
  const id = useId();
  const inner = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => inner.current!);
  useHeight(inner, value);
  const field = {
    ref: inner,
    id,
    value,
    placeholder,
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy(id, error, help),
  };
  return (
    <FieldFrame id={id} label={label} error={error} help={help}>
      {type !== "text" ? (
        <input {...field} {...INPUTS[type]} onChange={(event) => onChange(event.target.value)} className={`h-12 ${fieldBox}`} />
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
