// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from "vitest";

const items = [{ itemId: "it_1", offeredKg: 60 }];

/** The app after opening or reloading it. */
async function reload() {
  vi.resetModules();
  return { ...(await import("./newSale")), ...(await import("@/auth")) };
}
beforeEach(() => sessionStorage.clear());

it("keeps what was filled in after a reload, until it is saved", async () => {
  const first = await reload();
  first.changeNewSale({ items });
  first.changeNewSale({ name: "Mixed vegetables" });
  const second = await reload();
  expect(second.useNewSale.getState()).toEqual({ items, name: "Mixed vegetables" });
  second.forgetNewSale();
  expect((await reload()).useNewSale.getState()).toEqual({});
});

it("is empty for the next person after signing out, but not after a session that ended", async () => {
  const { changeNewSale, useNewSale, signIn, signOut, endSession } = await reload();
  signIn("distributor");
  changeNewSale({ items });
  // The same person signs in again, and goes on.
  endSession();
  expect(useNewSale.getState()).toEqual({ items });
  signIn("distributor");
  signOut();
  expect(useNewSale.getState()).toEqual({});
});
