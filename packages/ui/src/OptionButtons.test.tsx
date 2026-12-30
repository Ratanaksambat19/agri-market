// @vitest-environment happy-dom
import { act } from "react";
import { expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { OptionButtons } from "./OptionButtons";

withPage();

const options = [{ value: "CASH", label: "Cash" }, { value: "KHQR", label: "KHQR" }];
const radios = () => [...document.querySelectorAll<HTMLInputElement>("input[type=radio]")];
const draw = (value: string | null, onChange = vi.fn()) =>
  show(<OptionButtons label="Payment" columns={2} value={value} onChange={onChange} options={options} />);

it("is a named group of radio buttons, with nothing chosen at first", () => {
  draw(null);
  expect(document.querySelector("fieldset > legend")!.textContent).toBe("Payment");
  expect(radios().map((radio) => [radio.labels![0].textContent, radio.checked])).toEqual([["Cash", false], ["KHQR", false]]);
  draw("KHQR");
  expect(radios().map((radio) => radio.checked)).toEqual([false, true]);
});

it("tells which one is tapped, and leaves the choice to the screen", () => {
  const onChange = vi.fn();
  draw(null, onChange);
  act(() => document.querySelectorAll("label")[1].click());
  expect(onChange).toHaveBeenCalledExactlyOnceWith("KHQR");
  expect(radios().map((radio) => radio.checked)).toEqual([false, false]);
});

// Next.js keeps earlier screens in the page, so the same group can be there twice.
it("keeps two groups with the same label apart", () => {
  const group = (value: string) => <OptionButtons label="Payment" columns={2} value={value} onChange={() => {}} options={options} />;
  show(<>{group("CASH")}{group("KHQR")}</>);
  expect(radios().map((radio) => radio.checked)).toEqual([true, false, false, true]);
  expect(new Set(radios().map((radio) => radio.name)).size).toBe(2);
});
