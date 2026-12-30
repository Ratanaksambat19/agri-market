// @vitest-environment happy-dom
import { act, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { matches, SearchField } from "./SearchField";

describe("matches", () => {
  it.each([
    ["capitals and spaces", "Morning  Glory", " morning glory"],
    ["the start of a word", "ត្រកួន", "ត្រក"],
    ["nothing typed yet", "Pumpkin", "  "],
    ["words in another order", "Morning glory", "glory morn"],
    ["a Khmer name with a space", "សណ្ដែក កួរ", "សណ្ដែកកួរ"],
    ["a Khmer search with a space", "សណ្ដែកកួរ", "សណ្ដែក កួរ"],
    ["an invisible space in the name", "សណ្ដែក\u200bកួរ", "សណ្ដែកកួរ"],
    ["invisible spaces in the search", "ត្រកួន", "\ufeffត្រ\u200bកួន\u200b"],
    ["only an invisible space in the search", "ត្រកួន", "\u200b"],
    ["Latin accents in two forms", "Cr\u00e8me", "cre\u0300me"],
    ["Khmer digits", "0147 Dara", "១៤៧"],
    ["ោ typed in two halves", "ប៉េងប៉ោះ", "ប៉េងប៉\u17c1\u17b6ះ"],
    ["ើ typed in two halves", "ដំណើប", "ដំណ\u17c1\u17b8ប"],
    ["marks in another order", "ត្បូងឃ្មុំ", "ត្បូងឃ្ម\u17c6\u17bb"],
    ["a sign typed after the vowel", "ប៉េងប៉ោះ", "ប\u17c1\u17c9ង"],
    ["a small ត in place of the ដ that looks the same", "សណ្ដែក", "សណ្តែក"],
  ])("finds with %s", (_what, name, search) => expect(matches(name, search)).toBe(true));

  it.each([
    ["Pumpkin", "glory"],
    ["Morning glory", "morning bean"],
    ["ត្រកួន", "ត្រសក់"],
    // Only the small letters look the same.
    ["ដំឡូង", "តំឡូង"],
  ])("does not find %s with %s", (name, search) => expect(matches(name, search)).toBe(false));

  it("finds a name after every key on the way to it, so the list does not flicker", () => {
    for (const name of ["ប៉េងប៉ោះ", "សណ្ដែកកួរ", "ត្បូងឃ្មុំ", "Morning glory"]) {
      for (let length = 1; length <= name.length; length++) expect(matches(name, name.slice(0, length))).toBe(true);
    }
  });
});

describe("SearchField", () => {
  withPage();
  const input = () => document.querySelector("input")!;
  const clear = () => document.querySelector("button");
  function Search() {
    const [search, setSearch] = useState("");
    return <SearchField label="Search items" value={search} onChange={setSearch} />;
  }
  function type(text: string) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), text);
    act(() => { input().dispatchEvent(new InputEvent("input", { bubbles: true })); });
  }

  it("has a clear button while there is text, which keeps the keyboard open", () => {
    show(<Search />);
    expect(clear()).toBeNull();
    type("ត្រក");
    act(() => clear()!.click());
    expect([input().value, clear(), document.activeElement]).toEqual(["", null, input()]);
  });

  it("closes the keyboard on Enter, but not on the Enter that chooses a word", () => {
    show(<Search />);
    const blur = vi.spyOn(input(), "blur");
    const enter = (isComposing: boolean) =>
      act(() => { input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, isComposing })); });
    enter(true);
    expect(blur).not.toHaveBeenCalled();
    enter(false);
    expect(blur).toHaveBeenCalledOnce();
  });
});
