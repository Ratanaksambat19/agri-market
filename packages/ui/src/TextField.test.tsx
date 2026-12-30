// @vitest-environment happy-dom
import { act, createRef, useState } from "react";
import { expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { NumberField } from "./NumberField";
import { SelectField } from "./SelectField";
import { TextField } from "./TextField";

withPage();
const onChange = vi.fn();
const area = () => document.querySelector("textarea")!;

/** The box holds this text, with the cursor at the "|". */
function change(text: string, inputType: string) {
  const write = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  write.call(area(), text.replace("|", ""));
  area().setSelectionRange(text.indexOf("|"), text.indexOf("|"));
  act(() => { area().dispatchEvent(new InputEvent("input", { bubbles: true, inputType })); });
}

it.each([
  ["lines in between", "red\r\nrice \n\n from Takeo|", "red rice from Takeo"],
  ["a line break at the end, as from a spreadsheet", "rice\n|", "rice"],
  ["a line break at the start", "\nrice|", "rice"],
  ["before other text", "red\n|rice", "red rice"],
])("pasting: %s", (_what, text, result) => {
  show(<TextField label="Name" value="" onChange={onChange} />);
  change(text, "insertFromPaste");
  expect(onChange).toHaveBeenLastCalledWith(result);
});

it("keeps the cursor where the pasted text ends", () => {
  function Name() {
    const [name, setName] = useState("AB");
    return <TextField label="Name" value={name} onChange={setName} />;
  }
  show(<Name />);
  change("Ax\ny|B", "insertFromPaste");
  expect([area().value, area().selectionStart]).toEqual(["Ax yB", 4]);
});

it("ignores Enter, also from a keyboard that does not name the key", () => {
  show(<TextField label="Name" value="AB" onChange={onChange} />);
  const press = (isComposing: boolean) => {
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing });
    act(() => { area().dispatchEvent(event); });
    return event.defaultPrevented;
  };
  expect(press(false)).toBe(true);
  // This one chooses a word.
  expect(press(true)).toBe(false);
  change("A\n|B", "insertLineBreak");
  expect(onChange).toHaveBeenLastCalledWith("AB");
});

it("links the label, the error and the help to the field", () => {
  show(<TextField type="tel" label="Phone" value="" onChange={onChange} error="Missing" help="We call you" />);
  const input = document.querySelector("input")!;
  const parts = input.getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)!.textContent);
  expect(parts).toEqual(["Missing", "We call you"]);
  expect(input.labels![0].textContent).toBe("Phone");
  expect([input.type, input.autocomplete, input.getAttribute("aria-invalid")]).toEqual(["tel", "tel", "true"]);
});

it("SelectField shows nothing until something is chosen", () => {
  const field = (value: string) =>
    show(<SelectField label="Province" value={value} onChange={onChange} options={[{ value: "1", label: "Takeo" }]} />);
  field("");
  const select = document.querySelector("select")!;
  expect(select.options[select.selectedIndex].textContent).toBe("");
  field("1");
  expect([...select.options].map((option) => option.textContent)).toEqual(["Takeo"]);
});

it("gives the field to a form that wants to move there", () => {
  const field = createRef<HTMLElement>();
  const others = { label: "Name", onChange: () => {}, ref: field };
  for (const [tag, one] of [
    ["TEXTAREA", <TextField key="text" {...others} value="" />],
    ["INPUT", <TextField key="tel" {...others} type="tel" value="" />],
    ["INPUT", <NumberField key="number" {...others} value={1} />],
    ["SELECT", <SelectField key="select" {...others} value="" options={[]} />],
  ] as const) {
    show(one);
    act(() => field.current!.focus());
    expect(document.activeElement?.tagName).toBe(tag);
  }
});
