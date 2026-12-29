// @vitest-environment happy-dom
import { act, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { NumberField, parseNumber } from "./NumberField";

describe("parseNumber", () => {
  it("reads numbers the way people type and paste them", () => {
    expect(["3 000៛", "3,000", "៣០០០", "0", "007", "", "kg"].map(parseNumber)).toEqual([3000, 3000, 3000, 0, 7, null, null]);
  });

  it.each([
    ["3.000៛", 3000],
    ["៣.០០០", 3000],
    ["1,234,567", 1234567],
    ["1.234.500 ៛", 1234500],
    // Three digits after one sign could also be a decimal. In riel and whole kg, thousands are far more likely.
    ["2.500", 2500],
  ])("takes the sign in %s as thousands", (typed, number) => expect(parseNumber(typed)).toBe(number));

  it.each([
    ["2.5", 2],
    ["2,5", 2],
    ["២.៥", 2],
    ["2.", 2],
    ["0.500", 0],
    [".5", null],
    ["3,000.50", 3000],
    ["1.234,56", 1234],
    ["1 234,5", 1234],
    ["1,2345", 1],
    ["12,34", 12],
    ["3000,000", 3000],
    ["1,234.567", 1234],
  ])("never counts what follows the decimal sign in %s", (typed, number) => expect(parseNumber(typed)).toBe(number));
});

describe("NumberField", () => {
  withPage();
  const input = () => document.querySelector("input")!;
  const onChange = vi.fn();

  function Field({ start = null, ...props }: { start?: number | null; max?: number; compact?: boolean; error?: string; suffix?: string }) {
    const [value, setValue] = useState(start);
    return <NumberField label="Price" value={value} onChange={(next) => { onChange(next); setValue(next); }} {...props} />;
  }
  const focus = () => act(() => input().focus());

  /** Puts text at the cursor, like a key or a paste. */
  function insert(text: string, isComposing = false) {
    const { value, selectionStart, selectionEnd } = input();
    // Not input.value = ..., because React would think that it wrote this itself.
    const write = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    write.call(input(), value.slice(0, selectionStart!) + text + value.slice(selectionEnd!));
    input().setSelectionRange(selectionStart! + text.length, selectionStart! + text.length);
    act(() => { input().dispatchEvent(new InputEvent("input", { bubbles: true, isComposing })); });
  }
  const type = (text: string) => [...text].forEach((key) => insert(key));
  const box = () => [input().value, input().selectionStart];

  it("shows 3,000, and 3000 with all of it selected on focus", () => {
    show(<Field start={3000} />);
    expect(input().value).toBe("3,000");
    focus();
    expect([input().value, input().selectionStart, input().selectionEnd]).toEqual(["3000", 0, 4]);
    act(() => input().blur());
    expect(input().value).toBe("3,000");
  });

  it("is null when it is empty, not 0", () => {
    show(<Field start={5} />);
    focus();
    insert("");
    expect(input().value).toBe("");
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it.each([["2.5", "2.", 2], ["2,5", "2,", 2], ["3.000", "3.", 3], [".5", ".", null]])(
    "typing %s stops at %s, so the box shows what counts",
    (keys, shown, number) => {
      show(<Field />);
      focus();
      type(keys);
      expect(input().value).toBe(shown);
      expect(onChange).toHaveBeenLastCalledWith(number);
      act(() => input().blur());
      expect(input().value).toBe(number === null ? "" : String(number));
    },
  );

  it("keeps the cursor after a Khmer digit, a letter or a sign in the middle", () => {
    show(<Field start={3000} />);
    focus();
    input().setSelectionRange(2, 2);
    type("៥");
    expect(box()).toEqual(["30500", 3]);
    type("a");
    expect(box()).toEqual(["30500", 3]);
    type("៦");
    expect(box()).toEqual(["305600", 4]);
    expect(onChange).toHaveBeenLastCalledWith(305600);
  });

  it("does not touch the text while a keyboard builds it", () => {
    show(<Field />);
    focus();
    insert("៣", true);
    insert("០", true);
    expect(input().value).toBe("៣០");
    expect(onChange).toHaveBeenLastCalledWith(30);
    act(() => { input().dispatchEvent(new CompositionEvent("compositionend", { bubbles: true })); });
    expect(input().value).toBe("30");
  });

  it("stops at max", () => {
    show(<Field max={100} />);
    focus();
    type("150");
    expect(input().value).toBe("100");
    expect(onChange).toHaveBeenLastCalledWith(100);
  });

  it("shows a value that the screen sets while someone types", () => {
    const field = (value: number | null) => show(<NumberField label="Price" value={value} onChange={() => {}} />);
    field(5);
    focus();
    field(1200);
    expect(input().value).toBe("1200");
    field(null);
    expect(input().value).toBe("");
  });

  it("is described by its unit and its error", () => {
    show(<Field compact suffix="kg" error="Too much" />);
    const parts = input().getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)!.textContent);
    expect(parts).toEqual(["kg", "Too much"]);
    expect([input().getAttribute("aria-label"), input().getAttribute("aria-invalid")]).toEqual(["Price", "true"]);
  });
});
