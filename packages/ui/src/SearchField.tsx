"use client";

import { useRef } from "react";
import { t } from "@agri/shared";
import { fieldBox } from "./FieldError";
import { CloseIcon, SearchIcon } from "./icons";

// Khmer text can hold invisible spaces (U+200B) between words, and one letter can be stored in two ways.
const clean = (text: string) => text.normalize("NFC").replace(/\u200b/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** True when the name holds the search text. Capitals and extra spaces do not matter. */
export const matches = (name: string, search: string): boolean => clean(name).includes(clean(search));

interface Props {
  label: string;
  value: string;
  onChange: (text: string) => void;
}

export function SearchField({ label, value, onChange }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <SearchIcon className="pointer-events-none absolute top-3.5 left-3 size-5 text-muted" />
      <input
        ref={ref}
        type="text"
        role="searchbox"
        enterKeyHint="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // Closes the keyboard. The list already shows the result.
          if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
        }}
        className={`h-12 pr-12 pl-10 ${fieldBox}`}
      />
      {value && (
        <button
          type="button"
          aria-label={t("common.clearSearch")}
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
          className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-button text-muted"
        >
          <CloseIcon className="size-5" />
        </button>
      )}
    </div>
  );
}
