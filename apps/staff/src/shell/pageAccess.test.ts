import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ComponentType } from "react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { DeliveryDetail, Permission, SaleDetail, StaffMe, StaffApi } from "@agri/api";
import { AccessProvider } from "@/access";
import { ApiContext } from "@/api";
import { setLocale, t } from "@/lib/i18n";
import { changeNewSale } from "@/lib/newSale";
import { keys } from "@/queries/keys";

// A hook without its permission never loads. A page that opens anyway then shows "Loading" for ever.
// So this opens every page for people who miss one permission. Each must show a screen, or "You cannot open this page".

// Step 2 of a new sale only opens with the items of step 1.
changeNewSale({ items: [{ itemId: "it_1", offeredKg: 60 }] });

const params = vi.hoisted(() => ({ current: {} as Record<string, string> }));
vi.mock("next/navigation", () => ({
  useParams: () => params.current,
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
}));

const files = import.meta.glob<{ default: ComponentType }>("../app/[(]staff[)]/**/page.tsx", { eager: true });
const pages = Object.entries(files)
  .map(([file, { default: Page }]) => ({ path: file.replace(/^.*\(staff\)|\/page\.tsx$/g, ""), Page }))
  // The first page only sends people on.
  .filter(({ path }) => path !== "");
const SALE = ["draft", "open", "closed", "ready_for_pickup", "completed"] as const;
const DELIVERY = ["waiting_goods", "ready_for_pickup", "finished"] as const;

const TIME = "2026-12-28T08:00:00Z";
const point = { id: "sen_sok", name: "Sen Sok" };
const province = { id: "kampong_thom", name: "Kampong Thom" };
const item = { id: "it_1", code: "VEG-001", nameKm: "ត្រកួន", nameEn: "Morning glory", photoKey: null, photoUrl: null, pricePerKg: 3000, usualKg: 60, hidden: false };
const handover = { orderNumber: "0147", buyerName: "Dara", amount: 0, packs: 0, parts: [], laterParts: [] };
const page = (list: object) => ({ pages: [{ ...list, nextCursor: null }], pageParams: [null] });

const saleWith = (status: SaleDetail["status"]): SaleDetail => ({
  number: "SO-0031", name: "Mixed vegetables", province, status,
  sellingDate: "2026-12-28", pickupDate: "2026-12-29", closesAt: TIME,
  itemCount: 1, offeredKg: 60, orderedKg: 20, buyerCount: 1, totalAmount: 60_000, orderCount: 1, collectedCount: 0,
  version: 1, channelPost: "sent",
  items: [{ id: "si_1", itemId: "it_1", nameKm: item.nameKm, nameEn: item.nameEn, photoUrl: null, pricePerKg: 3000, offeredKg: 60, orderedKg: 20, hidden: false }],
  points: [{ ...point, buyerCount: 1, orderedKg: 20 }],
});
const deliveryWith = (status: DeliveryDetail["status"]): DeliveryDetail => ({
  saleNumber: "SO-0031", saleName: "Mixed vegetables", pickupDate: "2026-12-29", point, status,
  expectedPacks: 20, receivedPacks: null, orders: 1, ordersCollected: 0, buyers: 1, items: [], arrivedAt: null, arrivedBy: null, finishedAt: null, finishedBy: null,
});

/** What the server would answer, by the first part of the key in queries/keys.ts. A new key needs a line here. */
const answersFor = (sale: SaleDetail, delivery: DeliveryDetail): Record<string, unknown> => ({
  me: { name: "Test", username: "test", role: { key: "test", name: "Test" }, points: [point], permissions: {} } satisfies StaffMe,
  items: [item],
  sales: page({ sales: [sale] }),
  sale,
  provinces: [province],
  postPreview: { html: "<b>Mixed vegetables</b>", button: "Order" },
  orderTotals: { final: true, offeredKg: 60, orderedKg: 20, items: [] },
  saleOrders: page({ orders: [] }),
  sortingList: { points: [] },
  deliveries: [delivery],
  delivery,
  pickupList: [],
  pickupSummary: { ordersCollected: 0, money: { cash: 0, khqr: 0, total: 0 }, ordersLeft: [] },
  handover,
  orderGoods: handover,
});

const ALL: Permission[] = [
  "ITEMS.VIEW", "ITEMS.CREATE", "ITEMS.EDIT",
  "SALES.VIEW", "SALES.CREATE", "SALES.EDIT", "SALES.PUBLISH", "SALES.SET_CLOSING",
  "ORDERS.VIEW", "ORDERS.EXPORT",
  "DELIVERY.VIEW", "DELIVERY.ARRIVE", "DELIVERY.HANDOVER",
];

/** Draws the page, answers what it asked, and draws it again, until it asks for nothing new. `used` has the answers it got. */
function open(Page: ComponentType, permissions: Permission[], answers: Record<string, unknown>): { html: string; used: string[] } {
  const used: string[] = [];
  params.current = { number: "SO-0031", pointId: point.id, orderNumber: "0147", id: item.id };
  const client = new QueryClient();
  const grant = { signedIn: true, permissions: Object.fromEntries(permissions.map((one) => [one, "ALL"])), pointIds: [point.id] };
  const inside = { grant, children: createElement(Page) };
  const draw = () =>
    renderToString(
      createElement(QueryClientProvider, { client },
        createElement(ApiContext, { value: {} as StaffApi },
          createElement(AccessProvider, inside))),
    );
  for (;;) {
    const html = draw();
    // A query without its permission has enabled: false, and the server is never asked.
    const asked = client.getQueryCache().getAll().filter(({ state, options }) =>
      state.data === undefined && (options as { enabled?: boolean }).enabled !== false);
    if (asked.length === 0) return { html, used };
    for (const { queryKey } of asked) {
      const name = String(queryKey[0]);
      const answer = answers[name];
      if (answer === undefined) throw new Error(`Add an answer for ${JSON.stringify(queryKey)}`);
      client.setQueryData(queryKey, answer);
      used.push(name);
    }
  }
}

/** Opens the page in every status that can make a difference. One that never asks for a sale looks the same for each. */
function* openAll(Page: ComponentType, permissions: Permission[]) {
  for (const sale of SALE) {
    const usedForSale: string[] = [];
    for (const delivery of DELIVERY) {
      const answers = answersFor(saleWith(sale), deliveryWith(delivery));
      const { html, used } = open(Page, permissions, answers);
      yield { sale, delivery, answers, html };
      usedForSale.push(...used);
      if (!used.some((name) => name === "delivery" || name === "deliveries")) break;
    }
    if (!usedForSale.some((name) => name === "sale" || name === "sales")) break;
  }
}

it("knows an answer for every key", () => {
  const names = Object.values(keys).map((key) => (typeof key === "function" ? key() : key)[0]);
  expect(Object.keys(answersFor(saleWith("open"), deliveryWith("finished"))).sort()).toEqual(names.sort());
});

// Many pages for many people. On a busy machine that takes longer than the usual 5 seconds.
it("no page loads for ever when one permission is missing", { timeout: 30_000 }, () => {
  setLocale("en");
  const endless: string[] = [];
  const closed = new Set<string>();
  const opened = new Set<string>();
  for (const { path, Page } of pages) {
    for (const missing of [null, ...ALL]) {
      for (const { sale, delivery, html } of openAll(Page, ALL.filter((one) => one !== missing))) {
        // A screen has a title. A page that only sends people on has none, and shows "Loading" until it has left.
        if (html.includes("<h1") && html.includes(t("common.loading"))) endless.push(`${path} without ${missing}, ${sale}, ${delivery}`);
        if (html.includes(t("error.noAccess"))) closed.add(`${path} without ${missing}`);
        else if (html.includes("<h1") && missing === null) opened.add(path);
      }
    }
  }
  expect(endless).toEqual([]);
  // Without these, the test would also pass if it opened nothing, or closed everything.
  expect(opened.size).toBe(pages.length);
  expect(opened.size).toBeGreaterThan(14);
  expect(closed).toContain("/sales/new without ITEMS.VIEW");
  expect(closed).toContain("/sales/[number]/edit/details without SALES.CREATE");
  expect(closed).toContain("/sales/[number]/edit/items without SALES.EDIT");
});

/** The page behind an address of the sample data. */
const pageAt = (href: string) =>
  // An address without a parameter wins: /sales/new is not a sale.
  [...pages].sort((a, b) => a.path.split("[").length - b.path.split("[").length)
    .find(({ path }) => new RegExp(`^${path.replace(/\[\w+\]/g, "[^/]+")}$`).test(href.split("?")[0]));

// Rule P5: hide what is not allowed. The Playwright tests check the buttons, but a link that leads nowhere looks fine there.
it.each<[string, Permission[]]>([
  ["may only look", ["ITEMS.VIEW", "SALES.VIEW", "ORDERS.VIEW", "DELIVERY.VIEW"]],
  ["may not see deliveries", ALL.filter((one) => one !== "DELIVERY.VIEW")],
  ["may not hand over goods", ALL.filter((one) => one !== "DELIVERY.HANDOVER")],
  ["may not see items", ALL.filter((one) => one !== "ITEMS.VIEW")],
  ["may not change a draft", ALL.filter((one) => one !== "SALES.EDIT")],
])("no link leads to a page that stays closed, for someone who %s", (_, permissions) => {
  setLocale("en");
  const links = new Set<string>();
  const closed = new Set<string>();
  for (const { path, Page } of pages) {
    for (const { sale, delivery, answers, html } of openAll(Page, permissions)) {
      const [, content = ""] = html.split("<main");
      for (const [, href] of content.matchAll(/href="(\/[^"]+)"/g)) {
        // The page of a draft only sends people on, to its first step.
        const target = pageAt(sale === "draft" && /^\/sales\/SO-\d+$/.test(href) ? `${href}/edit/items` : href);
        if (!target) throw new Error(`${path} links to ${href}, which does not exist`);
        links.add(href);
        if (open(target.Page, permissions, answers).html.includes(t("error.noAccess"))) closed.add(`${path} to ${href}, ${sale}, ${delivery}`);
      }
    }
  }
  expect([...closed]).toEqual([]);
  expect(links.size).toBeGreaterThan(3);
});
