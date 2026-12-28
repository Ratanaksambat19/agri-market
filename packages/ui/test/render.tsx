import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, vi } from "vitest";

// Draws components in happy-dom. A test file that uses this starts with "// @vitest-environment happy-dom".

let root: Root;

/** Call once in a test file. Every test then starts with an empty page. */
export function withPage() {
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    root = createRoot(document.body.appendChild(document.createElement("div")));
  });
  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });
}

export const show = (children: ReactNode) => act(() => root.render(children));

export const text = () => document.body.textContent;
