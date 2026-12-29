// @vitest-environment happy-dom
import { act } from "react";
import { expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { Button } from "./Button";
import { ConfirmSheet } from "./ConfirmSheet";

withPage();

const dialog = () => document.querySelector("dialog")!;
const button = (name: string) => [...document.querySelectorAll("button")].find((each) => each.textContent === name)!;

/** Every way out that works without a finger. ui-6-sheet-gestures.spec.ts has the others. */
const waysOut: Record<string, () => void> = {
  "the cancel button": () => button("Keep").click(),
  "the grip": () => dialog().querySelector<HTMLElement>("header button")!.click(),
  "Escape": () => dialog().dispatchEvent(new Event("cancel", { cancelable: true })),
  "a tap outside": () => {
    dialog().dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    dialog().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  },
};

it.each(Object.entries(waysOut))("closes with %s, but not while its button is loading", async (_name, leave) => {
  const onClose = vi.fn();
  // The observer in ConfirmSheet reports a little later.
  const draw = async (loading: boolean) => {
    show(
      <ConfirmSheet open title="Delete?" onClose={onClose} confirm={<Button loading={loading}>Delete</Button>} cancelLabel="Keep">
        text
      </ConfirmSheet>,
    );
    await act(() => new Promise((resolve) => setTimeout(resolve)));
  };
  await draw(true);
  act(leave);
  expect(onClose).not.toHaveBeenCalled();
  expect(button("Keep").disabled).toBe(true);
  // It failed, so the person may leave again.
  await draw(false);
  act(leave);
  expect(onClose).toHaveBeenCalledOnce();
});

it("opens again when the browser closes it while it is saving", async () => {
  const onClose = vi.fn();
  show(<ConfirmSheet open title="Delete?" onClose={onClose} confirm={<Button loading>Delete</Button>} cancelLabel="Keep">text</ConfirmSheet>);
  await act(() => new Promise((resolve) => setTimeout(resolve)));
  act(() => dialog().close());
  expect(dialog().open).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
});
