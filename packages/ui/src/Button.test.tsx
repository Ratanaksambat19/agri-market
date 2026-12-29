// @vitest-environment happy-dom
import { act, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { Button } from "./Button";

withPage();
const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
beforeEach(() => {
  vi.useFakeTimers();
  warning.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const button = () => document.querySelector("button")!;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** All in one task, so React cannot draw in between. */
const tap = (times: number) => act(() => { for (let i = 0; i < times; i++) button().click(); });

/** Like useMutation: `loading` only becomes true in a later task. */
function Send({ onSend, type, takes = 1000 }: { onSend: () => void; type?: "submit"; takes?: number }) {
  const [loading, setLoading] = useState(false);
  function send() {
    onSend();
    setTimeout(() => setLoading(true), 0);
    setTimeout(() => setLoading(false), takes);
  }
  return <Button type={type} loading={loading} onClick={send}>send</Button>;
}

it("sends once for ten taps, in the same instant and while it loads", async () => {
  const onSend = vi.fn();
  show(<Send onSend={onSend} />);
  tap(10);
  expect(onSend).toHaveBeenCalledTimes(1);
  await wait(10);
  expect([button().disabled, button().getAttribute("aria-busy")]).toEqual([true, "true"]);
  for (let i = 0; i < 10; i++) {
    tap(1);
    await wait(80);
  }
  expect(onSend).toHaveBeenCalledTimes(1);
});

it.each([1000, 10])("can send again right after a request of %i ms", async (takes) => {
  const onSend = vi.fn();
  show(<Send onSend={onSend} takes={takes} />);
  tap(1);
  await wait(1);
  await wait(takes);
  expect([button().disabled, button().getAttribute("aria-busy")]).toEqual([false, null]);
  tap(1);
  expect(onSend).toHaveBeenCalledTimes(2);
});

it("can be pressed again when nothing was sent, such as after a field with an error", async () => {
  const onClick = vi.fn();
  show(<Button loading={false} onClick={onClick}>save</Button>);
  tap(1);
  await wait(60);
  tap(1);
  expect(onClick).toHaveBeenCalledTimes(2);
});

it("submits a form once, and tells the parents about one tap", () => {
  const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
  const onParent = vi.fn();
  show(<form onSubmit={onSubmit} onClick={onParent}><Send type="submit" onSend={() => {}} /></form>);
  tap(10);
  expect([onSubmit.mock.calls.length, onParent.mock.calls.length]).toEqual([1, 1]);
});

it("counts every tap when it never loads", () => {
  const onClick = vi.fn();
  show(<Button onClick={onClick}>+1</Button>);
  tap(10);
  expect(onClick).toHaveBeenCalledTimes(10);
});

it("keeps its name while it loads, and shows the spinner in the place of the icon", () => {
  show(<Button loading icon={<svg />}>send</Button>);
  expect(button().textContent).toBe("send");
  expect(document.querySelector("svg")).toBeNull();
  expect(document.querySelectorAll('[aria-hidden="true"]')).toHaveLength(1);
});

it("warns a developer who forgot `loading`, once: after a promise, or two quick clicks", async () => {
  const sends = async () => {};
  for (const [label, onClick] of [["pay", sends], ["save", () => {}]] as const) {
    warning.mockClear();
    show(<Button key={label} onClick={onClick}>{label}</Button>);
    tap(3);
    expect(warning).toHaveBeenCalledOnce();
    expect(warning.mock.calls[0][0]).toContain(`Button "${label}"`);
  }
  warning.mockClear();
  // Two clicks with time between them, and a button that knows about loading.
  show(<Button onClick={() => {}}>open</Button>);
  tap(1);
  await wait(400);
  tap(1);
  show(<Button key="send" loading={false} onClick={sends}>send</Button>);
  tap(3);
  expect(warning).not.toHaveBeenCalled();
});

it("does not warn in production", () => {
  vi.stubEnv("NODE_ENV", "production");
  show(<Button onClick={async () => {}}>pay</Button>);
  tap(2);
  expect(warning).not.toHaveBeenCalled();
});
