// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BasketChange, BuyerSale } from "@agri/api";

const NAME = "agri-basket-v3";

// Two sales of Appendix C, with their own prices.
const vegetables: BuyerSale = {
  number: "SO-0031", name: "Mixed vegetables", province: "Kampong Thom", sellingDate: "2026-12-28", pickupDate: "2026-12-29", closesAt: "2026-12-28T08:00:00Z", isOpen: true,
  items: [
    { id: "si_1", name: "Morning glory", photoUrl: null, pricePerKg: 3_000, offeredKg: 60, leftKg: 34 },
    { id: "si_2", name: "Long beans", photoUrl: null, pricePerKg: 4_500, offeredKg: 40, leftKg: 18 },
    { id: "si_3", name: "Cucumber", photoUrl: null, pricePerKg: 2_500, offeredKg: 80, leftKg: 40 },
  ],
};
const cucumbers: BuyerSale = {
  number: "SO-0032", name: "Cucumber and pumpkin", province: "Battambang", sellingDate: "2026-12-28", pickupDate: "2026-12-29", closesAt: "2026-12-28T09:00:00Z", isOpen: true,
  items: [
    { id: "si_7", name: "Cucumber", photoUrl: null, pricePerKg: 2_600, offeredKg: 90, leftKg: 40 },
    { id: "si_8", name: "Pumpkin", photoUrl: null, pricePerKg: 2_100, offeredKg: 70, leftKg: 30 },
  ],
};
const sales = [vegetables, cucumbers];
/** Order 0147 of Appendix C. */
const SAMPLE = { "SO-0031": { si_1: 2, si_2: 1, si_3: 2 }, "SO-0032": { si_7: 1, si_8: 2 } };

/** Opens the app. The basket reads the phone once, when the file loads, so each start needs a new copy. */
async function open() {
  vi.resetModules();
  return import("./store");
}
type Store = Awaited<ReturnType<typeof open>>;
let store: Store;
const basket = () => store.useBasket.getState();
const onPhone = () => JSON.parse(localStorage.getItem(NAME)!).state;

function fillSample({ setKg }: Store) {
  for (const [saleNumber, items] of Object.entries(SAMPLE)) {
    for (const [saleItemId, kg] of Object.entries(items)) setKg(saleNumber, saleItemId, kg);
  }
}

beforeEach(async () => {
  localStorage.clear();
  store = await open();
  fillSample(store);
});
afterEach(() => vi.unstubAllGlobals());

describe("choosing goods", () => {
  it("keeps the goods of two sales apart, also when they are the same product", () => {
    expect(basket()).toEqual(SAMPLE);
    store.setKg("SO-0031", "si_3", 4);
    expect(basket()).toEqual({ ...SAMPLE, "SO-0031": { si_1: 2, si_2: 1, si_3: 4 } });
  });

  it("removes an item at 0 kg, and the sale with its last item", () => {
    store.setKg("SO-0032", "si_7", 0);
    expect(basket()["SO-0032"]).toEqual({ si_8: 2 });
    store.setKg("SO-0032", "si_8", 0);
    expect(basket()).toEqual({ "SO-0031": SAMPLE["SO-0031"] });
    // Taking out what is not there changes nothing.
    store.setKg("SO-0032", "si_8", 0);
    store.removeSale("SO-0032");
    expect(basket()).toEqual({ "SO-0031": SAMPLE["SO-0031"] });
  });

  it("removes a sale, or everything", () => {
    store.removeSale("SO-0031");
    expect(basket()).toEqual({ "SO-0032": SAMPLE["SO-0032"] });
    store.clear();
    expect(basket()).toEqual({});
  });
});

describe("what the basket costs", () => {
  it("the sample basket is 8 kg and 22,300 riel", () => {
    const { groups, kg, amount } = store.basketGroups(basket(), sales);
    expect({ kg, amount }).toEqual({ kg: 8, amount: 22_300 });
    expect(groups.map(({ sale, kg, amount }) => [sale.number, kg, amount])).toEqual([["SO-0031", 5, 15_500], ["SO-0032", 3, 6_800]]);
    expect(groups[1].lines.map(({ item, kg, amount }) => [item.name, kg, amount])).toEqual([["Cucumber", 1, 2_600], ["Pumpkin", 2, 4_200]]);
  });

  it("shows a closed sale, but leaves it out of the total", () => {
    const { groups, kg, amount } = store.basketGroups(basket(), [vegetables, { ...cucumbers, isOpen: false }]);
    expect(groups).toHaveLength(2);
    expect({ kg, amount }).toEqual({ kg: 5, amount: 15_500 });
  });

  it("has no group for a sale or an item that the server no longer has", () => {
    expect(store.basketGroups(basket(), [cucumbers])).toMatchObject({ kg: 3, amount: 6_800, groups: [{ sale: cucumbers }] });
    const [, ...rest] = vegetables.items;
    expect(store.basketGroups(basket(), [{ ...vegetables, items: rest }])).toMatchObject({ kg: 3, amount: 9_500 });
    expect(store.basketGroups(basket(), [])).toEqual({ groups: [], kg: 0, amount: 0 });
  });

  it("makes the order of SRS 9.3", () => {
    expect(store.toOrderInput(basket(), "sen_sok", "+85512345678")).toEqual({
      dropoffPointId: "sen_sok",
      phone: "+85512345678",
      sales: [
        { saleNumber: "SO-0031", items: [{ saleItemId: "si_1", kg: 2 }, { saleItemId: "si_2", kg: 1 }, { saleItemId: "si_3", kg: 2 }] },
        { saleNumber: "SO-0032", items: [{ saleItemId: "si_7", kg: 1 }, { saleItemId: "si_8", kg: 2 }] },
      ],
    });
  });
});

describe("goods that the server no longer has", () => {
  /** What the basket screen shows and can order. */
  const shown = () => store.basketGroups(basket(), sales).groups.map(({ sale }) => sale);

  it("go away, so the rest can be ordered", () => {
    store.setKg("SO-9999", "si_1", 1);
    store.setKg("SO-0032", "si_99", 3);
    expect(store.removeUnknown(shown())).toBe(true);
    expect(basket()).toEqual(SAMPLE);
    expect(onPhone()).toEqual(SAMPLE);
    expect(store.toOrderInput(basket(), "sen_sok", "012345678").sales).toHaveLength(2);
    store.setKg("SO-9999", "si_1", 1);
    store.removeSale("SO-0031");
    store.removeSale("SO-0032");
    expect(store.removeUnknown(shown())).toBe(true);
    expect(basket()).toEqual({});
  });

  it("changes nothing when all are known, also in a closed sale, so an effect does not run for ever", () => {
    let updates = 0;
    store.useBasket.subscribe(() => updates++);
    expect(store.removeUnknown([vegetables, { ...cucumbers, isOpen: false }])).toBe(false);
    expect(updates).toBe(0);
    expect(basket()).toEqual(SAMPLE);
  });
});

describe("when the server says that the basket changed", () => {
  const closed: BasketChange = { reason: "SALE_CLOSED", saleNumber: "SO-0032" };
  const less: BasketChange = { reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0031", saleItemId: "si_3", wantedKg: 2, leftKg: 1 };
  const none: BasketChange = { reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0031", saleItemId: "si_1", wantedKg: 2, leftKg: 0 };

  it.each<[string, BasketChange[], object]>([
    ["a sale closed", [closed], { "SO-0031": SAMPLE["SO-0031"] }],
    ["less is left", [less], { ...SAMPLE, "SO-0031": { si_1: 2, si_2: 1, si_3: 1 } }],
    ["none is left", [none], { ...SAMPLE, "SO-0031": { si_2: 1, si_3: 2 } }],
    ["all of them together", [none, closed, less], { "SO-0031": { si_2: 1, si_3: 1 } }],
  ])("%s", (_what, changes, after) => {
    let updates = 0;
    store.useBasket.subscribe(() => updates++);
    store.applyChanges(changes);
    expect(basket()).toEqual(after);
    expect(onPhone()).toEqual(after);
    expect(store.useBasketChanges.getState()).toEqual(changes);
    // No screen sees half of it.
    expect(updates).toBe(1);
  });

  it("removes a sale whose last goods ran out", () => {
    store.applyChanges(["si_7", "si_8"].map((saleItemId) => ({ ...none, saleNumber: "SO-0032", saleItemId })));
    expect(basket()).toEqual({ "SO-0031": SAMPLE["SO-0031"] });
  });

  it("never adds goods that the buyer took out or lowered since", () => {
    store.setKg("SO-0031", "si_3", 0);
    store.setKg("SO-0031", "si_1", 1);
    store.applyChanges([less, { ...none, wantedKg: 5, leftKg: 4 }, { ...less, saleNumber: "SO-0099" }]);
    expect(basket()).toEqual({ ...SAMPLE, "SO-0031": { si_1: 1, si_2: 1 } });
  });

  it("remembers the last changes while the buyer goes on, until they are forgotten or the basket is cleared", () => {
    store.applyChanges([closed]);
    store.applyChanges([less]);
    store.setKg("SO-0031", "si_2", 3);
    expect(store.useBasketChanges.getState()).toEqual([less]);
    store.forgetChanges();
    expect(store.useBasketChanges.getState()).toEqual([]);
    store.applyChanges([less]);
    store.clear();
    expect(store.useBasketChanges.getState()).toEqual([]);
  });
});

describe("on the phone", () => {
  it("is still there when the app opens again, and stays empty after clear()", async () => {
    store = await open();
    expect(basket()).toEqual(SAMPLE);
    store.clear();
    store = await open();
    expect(basket()).toEqual({});
  });

  it("ignores the basket of version 2", async () => {
    localStorage.clear();
    localStorage.setItem("agri-demo-basket", JSON.stringify({ state: { saleNumber: "SO-0031", quantities: { si_1: 2 } }, version: 0 }));
    store = await open();
    expect(basket()).toEqual({});
  });

  it.each([
    ["{", {}],
    ["null", {}],
    ["5", {}],
    ['{"state":null,"version":0}', {}],
    ['{"state":["SO-0031"],"version":0}', {}],
    ['{"state":{"SO-0031":null,"SO-0032":{"si_7":1}},"version":0}', { "SO-0032": { si_7: 1 } }],
    ['{"state":{"SO-0031":{"si_1":-1,"si_2":1.5,"si_3":"2","si_4":null,"si_5":3},"SO-0032":{"si_7":0}},"version":0}', { "SO-0031": { si_5: 3 } }],
  ])("keeps what is right in %s, and works", async (saved, expected) => {
    localStorage.setItem(NAME, saved);
    store = await open();
    expect(basket()).toEqual(expected);
    store.setKg("SO-0032", "si_8", 1);
    expect(onPhone()).toMatchObject({ "SO-0032": { si_8: 1 } });
  });

  it.each([
    ["blocked", () => { throw new Error("blocked"); }],
    ["full", () => null],
  ])("works until the app closes when storage is %s", async (_why, getItem) => {
    const setItem = () => { throw new Error("QuotaExceededError"); };
    vi.stubGlobal("localStorage", { getItem, setItem, removeItem: getItem });
    store = await open();
    fillSample(store);
    expect(basket()).toEqual(SAMPLE);
  });

  it("follows a change in another tab, and does not undo it with its own next change", async () => {
    const other = await open();
    // The browser tells every tab except the one that made the change.
    const tell = (key: string | null) => window.dispatchEvent(new StorageEvent("storage", { key }));
    other.setKg("SO-0031", "si_4", 7);
    tell(NAME);
    expect(basket()).toEqual({ ...SAMPLE, "SO-0031": { ...SAMPLE["SO-0031"], si_4: 7 } });
    store.setKg("SO-0032", "si_7", 5);
    expect(onPhone()).toEqual({ "SO-0031": { ...SAMPLE["SO-0031"], si_4: 7 }, "SO-0032": { si_7: 5, si_8: 2 } });

    // The order was placed there.
    other.clear();
    tell(NAME);
    expect(basket()).toEqual({});

    fillSample(store);
    localStorage.clear();
    tell(null);
    expect(basket()).toEqual({});
  });

  it("starts empty for React, so the page of the server and the first render are the same", async () => {
    store = await open();
    expect(basket()).toEqual(SAMPLE);
    expect(store.useBasket.getInitialState()).toEqual({});
  });

  it("loads on the server", async () => {
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("localStorage", undefined);
    store = await open();
    expect(basket()).toEqual({});
  });
});
