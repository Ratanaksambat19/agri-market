// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { ScreenLayout } from "./ScreenLayout";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
// Only its place is tested here, so changes to the bar itself do not matter.
vi.mock("./OfflineBar", () => ({ OfflineBar: () => <aside /> }));

withPage();

it("has the offline bar between the header and the content", () => {
  show(<ScreenLayout title="Title">text</ScreenLayout>);
  expect(document.querySelector("header + aside + main")).not.toBeNull();
});
