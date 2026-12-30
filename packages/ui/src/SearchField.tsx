"use client";

import { useRef } from "react";
import { t } from "@agri/shared";
import { fieldBox } from "./FieldError";
import { CloseIcon, SearchIcon } from "./icons";

// Spaces and joiners that nobody sees. Khmer keyboards and copied text put U+200B between words.
const INVISIBLE = /[\u00ad\u200b-\u200d\u2060\ufeff]/g;
// Khmer vowels and signs. They follow one letter, and keyboards store several of them in any order.
const MARKS = /[\u17b6-\u17d1\u17dd]{2,}/g;
// These change the sound of the letter, and are typed before the vowel.
const FIRST = "\u17c9\u17ca\u17cc";
const rank = (mark: string) => (FIRST.includes(mark) ? "" : mark);
const inOrder = (marks: string) => [...marks].sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0)).join("");

/** The same text for everything that looks the same. NFC does this for Latin letters, but knows no Khmer. */
const clean = (text: string) =>
  text
    .replace(INVISIBLE, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u17e0-\u17e9]/g, (digit) => String(digit.charCodeAt(0) - 0x17e0))
    .replace(MARKS, inOrder)
    // One vowel typed as its two halves: េ and ា for ោ, េ and ី for ើ.
    .replace(/\u17b6\u17c1/g, "\u17c4")
    .replace(/\u17b8\u17c1/g, "\u17be")
    // A small ដ and a small ត below a letter look the same, and people write សណ្ដែក with either.
    .replace(/\u17d2\u178a/g, "\u17d2\u178f");

/**
 * True when the name holds every word of the search text, in any order. Capitals and spaces do not matter,
 * and Khmer matches however it was typed. Every name matches an empty search.
 */
export function matches(name: string, search: string): boolean {
  // Khmer has no fixed place for spaces, so those in the name do not count.
  const letters = clean(name).replace(/\s/g, "");
  return clean(search).split(/\s+/).every((word) => letters.includes(word));
}

interface Props {
  label: string;
  value: string;
  onChange: (text: string) => void;
}

/** Filter the list with `matches`. The label shows inside the box until something is typed. */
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
        // The phone's own suggestions would cover the list, or change a name it does not know.
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // Closes the keyboard. The list already shows the result.
          if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
        }}
        // With a line as tall as the box, Chrome does not cut the lowest Khmer letters of an <input>.
        className={`h-12 pr-12 pl-10 leading-12 text-ellipsis ${fieldBox}`}
      />
      {value && (
        <button
          type="button"
          aria-label={t("common.clearSearch")}
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
          className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-button text-muted active:bg-neutral-bg"
        >
          <CloseIcon className="size-5" />
        </button>
      )}
    </div>
  );
}
