// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { show, text, withPage } from "../test/render";
import { Notice } from "./Notice";

withPage();

it("reads out a warning, but not information", () => {
  show(<Notice tone="warning" title="Sold out">Choose other goods</Notice>);
  expect(document.querySelector("[role=alert]")!.textContent).toBe("Sold outChoose other goods");
  show(<Notice tone="info">Pay when you collect</Notice>);
  expect(document.querySelector("[role]")).toBeNull();
  expect(text()).toBe("Pay when you collect");
});

it("has a different icon for each, so nothing depends on the colour", () => {
  const icon = (tone: "info" | "warning") => {
    show(<Notice tone={tone}>text</Notice>);
    const svg = document.querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    return svg.innerHTML;
  };
  expect(icon("info")).not.toBe(icon("warning"));
});
