// @vitest-environment happy-dom
import { act, useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { CheckRow } from "./CheckRow";
import { ItemRow } from "./ItemRow";
import { NumberField } from "./NumberField";

withPage();
const onChange = vi.fn();
beforeEach(() => onChange.mockClear());

const one = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const checkbox = () => one<HTMLInputElement>('[type="checkbox"]');
const click = (element: Element) => act(() => (element as HTMLElement).click());

function Row({ photoUrl = "/a.webp" }: { photoUrl?: string | null }) {
  const [checked, setChecked] = useState(false);
  return (
    <CheckRow
      photoUrl={photoUrl}
      name="Pumpkin"
      detail="2,000 ៛/kg"
      checked={checked}
      onChange={(next) => { onChange(next); setChecked(next); }}
      end={<><NumberField compact label="Pumpkin" suffix="kg" value={40} onChange={() => {}} /><button>+</button></>}
    />
  );
}

it("ticks from the checkbox, the photo and the text", () => {
  show(<Row />);
  click(checkbox());
  click(one("img"));
  click([...document.querySelectorAll("span")].find((span) => span.textContent === "Pumpkin")!);
  expect(onChange.mock.calls).toEqual([[true], [false], [true]]);
  expect(checkbox().checked).toBe(true);
});

it("never ticks from anything at the end", () => {
  show(<Row />);
  const end = one("button").parentElement!;
  [end, ...end.querySelectorAll("*")].forEach(click);
  expect(onChange).not.toHaveBeenCalled();
  // For a screen reader too: the end belongs to no label, and the label is only the item.
  expect(end.closest("label")).toBeNull();
  expect([...checkbox().labels!].map((label) => label.textContent)).toEqual(["Pumpkin2,000 ៛/kg"]);
  expect(one<HTMLInputElement>("[inputmode]").labels).toHaveLength(0);
});

it("shows the icon for a photo that cannot load, until there is another photo", () => {
  const row = (photoUrl: string) => show(<ItemRow photoUrl={photoUrl} name="Pumpkin" />);
  row("/broken.webp");
  act(() => { one("img").dispatchEvent(new Event("error")); });
  expect([one("img"), one("svg")]).toEqual([null, expect.anything()]);
  row("/new.webp");
  expect(one("img").getAttribute("src")).toBe("/new.webp");
});
