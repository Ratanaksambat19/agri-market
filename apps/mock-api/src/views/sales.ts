import type { OrderTotal, Ref, SaleDetail, SaleItem, SaleOrderRow, SaleSummary, ShownStatus, SortingRow } from "@agri/api";
import { addDays, isoTime, onDate } from "../clock";
import type { View } from "../request";
import {
  findBuyer,
  findPoint,
  partAmount,
  partKg,
  partsOfSale,
  sum,
  type State,
  type StoredSale,
  type StoredSaleItem,
} from "../state";

/** Null while a draft has no selling day or closing time. */
export const closesAt = ({ sellingDate, closingTime }: Pick<StoredSale, "sellingDate" | "closingTime">) =>
  sellingDate && closingTime ? onDate(sellingDate, closingTime) : null;

export const pickupDate = ({ sellingDate }: Pick<StoredSale, "sellingDate">) => sellingDate && addDays(sellingDate, 1);

export const provinceRef = ({ state, text }: View, id: string | null): Ref | null => {
  const province = state.provinces.find((one) => one.id === id);
  return province ? { id: province.id, name: text(province.name) } : null;
};

export function pointRef({ state, text }: View, id: string): Ref {
  return { id, name: text(findPoint(state, id).shortName) };
}

/** Furthest behind first (SRS 7.1). */
const BEHIND = ["waiting_goods", "packing", "on_the_way", "arrived", "ready_for_pickup"] as const;

function shownStatus(state: State, sale: StoredSale): ShownStatus {
  if (sale.status !== "closed") return sale.status;
  const statuses = state.deliveries.filter((one) => one.saleNumber === sale.number).map((one) => one.status);
  const furthest = BEHIND.find((status) => statuses.includes(status));
  return furthest === undefined || furthest === "waiting_goods" ? "closed" : furthest;
}

export function saleSummary(view: View, sale: StoredSale): SaleSummary {
  const { state, text } = view;
  const parts = partsOfSale(state, sale.number).map(({ part }) => part);
  const closing = closesAt(sale);
  return {
    number: sale.number,
    name: text(sale.name),
    province: provinceRef(view, sale.provinceId),
    status: sale.status,
    shownStatus: shownStatus(state, sale),
    sellingDate: sale.sellingDate,
    pickupDate: pickupDate(sale),
    closesAt: closing === null ? null : isoTime(closing),
    offeredKg: sum(sale.items, (item) => item.offeredKg),
    orderedKg: sum(sale.items, (item) => item.orderedKg),
    // The screens compare this with ordersPaid, so a buyer who ordered twice counts twice.
    buyers: parts.length,
    totalAmount: sum(parts, partAmount),
    ordersPaid: parts.filter((part) => part.status === "paid").length,
    ordersNotCollected: parts.filter((part) => part.status === "not_collected").length,
  };
}

/** A draft follows its item. An open sale keeps the name, photo and price it opened with. */
function saleItemView({ state, text }: View, sale: StoredSale, saleItem: StoredSaleItem): SaleItem {
  const item = sale.status === "draft" ? state.items.find((one) => one.id === saleItem.itemId) : undefined;
  const { name, photoUrl, pricePerKg } = item ?? saleItem;
  const { id, itemId, offeredKg, orderedKg } = saleItem;
  return { id, itemId, name: text(name), photoUrl, pricePerKg, offeredKg, orderedKg };
}

export function saleDetail(view: View, sale: StoredSale): SaleDetail {
  const { state } = view;
  return {
    ...saleSummary(view, sale),
    version: sale.version,
    channelPost: sale.channelPost,
    items: sale.items.map((item) => saleItemView(view, sale, item)),
    points: state.points.map(({ id }) => {
      const parts = partsOfSale(state, sale.number, id);
      const delivery = state.deliveries.find((one) => one.saleNumber === sale.number && one.pointId === id);
      return {
        point: pointRef(view, id),
        // There is no delivery before the sale closes.
        status: delivery?.status ?? "waiting_goods",
        buyers: parts.length,
        packs: sum(parts, ({ part }) => partKg(part)),
      };
    }),
  };
}

export const orderTotals = ({ text }: View, sale: StoredSale): OrderTotal[] =>
  sale.items.map(({ id, name, photoUrl, offeredKg, orderedKg }) => ({
    saleItemId: id,
    name: text(name),
    photoUrl,
    offeredKg,
    orderedKg,
  }));

/** Newest first. The number decides between orders of the same millisecond. */
export const saleOrders = (view: View, sale: StoredSale): SaleOrderRow[] =>
  partsOfSale(view.state, sale.number)
    .sort((a, b) => b.order.placedAt - a.order.placedAt || b.order.number.localeCompare(a.order.number))
    .map(({ order, part }) => ({
      orderNumber: order.number,
      buyerName: findBuyer(view.state, order.buyerId).name,
      point: pointRef(view, order.pointId),
      placedAt: isoTime(order.placedAt),
      kg: partKg(part),
      amount: partAmount(part),
      status: part.status,
    }));

export function sortingList({ state, text }: View, sale: StoredSale, pointId: string): SortingRow[] {
  const names = new Map(sale.items.map((item) => [item.id, text(item.name)]));
  return partsOfSale(state, sale.number, pointId).map(({ order, part }) => ({
    orderNumber: order.number,
    buyerName: findBuyer(state, order.buyerId).name,
    packs: partKg(part),
    lines: part.lines.map((line) => ({ name: names.get(line.saleItemId)!, packs: line.kg })),
  }));
}
