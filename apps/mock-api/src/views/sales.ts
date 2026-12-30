import type { OrderTotals, PostPreview, Ref, SaleDetail, SaleItem, SaleOrder, SaleStatus, SaleSummary, SortingPoint } from "@agri/api";
import { addDays, isoTime, onDate } from "../clock";
import { photoUrl } from "../photos";
import { itemName, type View } from "../request";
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
import { countBuyers } from "./deliveries";

export const closesAt = ({ sellingDate, closingTime }: Pick<StoredSale, "sellingDate" | "closingTime">) =>
  onDate(sellingDate, closingTime);

export const pickupDate = ({ sellingDate }: Pick<StoredSale, "sellingDate">) => addDays(sellingDate, 1);

export function provinceRef({ state, text }: View, id: string): Ref {
  return { id, name: text(state.provinces.find((one) => one.id === id)!.name) };
}

export function pointRef({ state, text }: View, id: string): Ref {
  return { id, name: text(findPoint(state, id).shortName) };
}

/** Furthest behind first (SRS 7.1). */
const BEHIND = ["waiting_goods", "packing", "on_the_way", "arrived", "ready_for_pickup"] as const;

function shownStatus(state: State, sale: StoredSale): SaleStatus {
  if (sale.status !== "closed") return sale.status;
  const statuses = state.deliveries.filter((one) => one.saleNumber === sale.number).map((one) => one.status);
  const furthest = BEHIND.find((status) => statuses.includes(status));
  return furthest === undefined || furthest === "waiting_goods" ? "closed" : furthest;
}

export function saleSummary(view: View, sale: StoredSale): SaleSummary {
  const { state, text } = view;
  const parts = partsOfSale(state, sale.number).map(({ part }) => part);
  return {
    number: sale.number,
    name: text(sale.name),
    province: provinceRef(view, sale.provinceId),
    status: shownStatus(state, sale),
    sellingDate: sale.sellingDate,
    pickupDate: pickupDate(sale),
    closesAt: isoTime(closesAt(sale)),
    itemCount: sale.items.length,
    offeredKg: sum(sale.items, (item) => item.offeredKg),
    orderedKg: sum(sale.items, (item) => item.orderedKg),
    buyerCount: countBuyers(state, sale.number),
    totalAmount: sum(parts, partAmount),
    orderCount: parts.length,
    collectedCount: parts.filter((part) => part.status === "paid").length,
  };
}

/** A draft follows its item. An open sale keeps the name, photo and price it opened with. */
function saleItemView({ state }: View, sale: StoredSale, saleItem: StoredSaleItem): SaleItem {
  const item = sale.status === "draft" ? state.items.find((one) => one.id === saleItem.itemId) : undefined;
  const { name, photoKey, pricePerKg } = item ?? saleItem;
  const { id, itemId, ownPrice, offeredKg, orderedKg } = saleItem;
  return {
    id,
    itemId,
    nameKm: name.km,
    nameEn: name.en,
    photoUrl: photoUrl(photoKey),
    pricePerKg: ownPrice ?? pricePerKg,
    offeredKg,
    orderedKg,
    hidden: item?.hidden ?? false,
  };
}

export function saleDetail(view: View, sale: StoredSale): SaleDetail {
  const { state } = view;
  const points = state.points.map(({ id }) => ({
    ...pointRef(view, id),
    buyerCount: countBuyers(state, sale.number, id),
    orderedKg: sum(partsOfSale(state, sale.number, id), ({ part }) => partKg(part)),
  }));
  return {
    ...saleSummary(view, sale),
    version: sale.version,
    channelPost: sale.channelPost,
    items: sale.items.map((item) => saleItemView(view, sale, item)),
    points: points.filter(({ orderedKg }) => orderedKg > 0),
  };
}

const HTML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const escape = (text: string) => text.replace(/[&<>]/g, (letter) => HTML[letter]);

/** Always in Khmer, because the channel is. The real text can be different. */
export function postPreview({ state }: View, sale: StoredSale): PostPreview {
  const view: View = { state, text: ({ km }) => km };
  const { name, province, closesAt: closing, status } = saleSummary(view, sale);
  const items = sale.items.map((item) => {
    const { nameKm, pricePerKg } = saleItemView(view, sale, item);
    return `${escape(nameKm)}: ${pricePerKg.toLocaleString("en-US")} ៛/គីឡូ`;
  });
  const time = isoTime(Date.parse(closing) + 7 * 60 * 60_000).slice(11, 16);
  return {
    html: [`<b>${escape(name)}</b>`, `ពី${escape(province.name)}`, "", ...items, "", `បិទម៉ោង ${time}`].join("\n"),
    button: status === "draft" || status === "open" ? "បញ្ជាទិញ" : null,
  };
}

export const orderTotals = (view: View, sale: StoredSale): OrderTotals => ({
  final: sale.status !== "open",
  offeredKg: sum(sale.items, (item) => item.offeredKg),
  orderedKg: sum(sale.items, (item) => item.orderedKg),
  items: sale.items.map(({ id, name, offeredKg, orderedKg }) => ({
    saleItemId: id,
    name: itemName(view, name),
    offeredKg,
    orderedKg,
  })),
});

/** Newest first. The number decides between orders of the same millisecond. */
export const saleOrders = (view: View, sale: StoredSale): SaleOrder[] =>
  partsOfSale(view.state, sale.number)
    .sort((a, b) => b.order.placedAt - a.order.placedAt || b.order.number.localeCompare(a.order.number))
    .map(({ order, part }) => ({
      orderNumber: order.number,
      buyerName: findBuyer(view.state, order.buyerId).name,
      dropoffPoint: pointRef(view, order.pointId),
      placedAt: isoTime(order.placedAt),
      kg: partKg(part),
      amount: partAmount(part),
    }));

export function sortingPoint(view: View, sale: StoredSale, pointId: string): SortingPoint {
  const { state } = view;
  const names = new Map(sale.items.map((item) => [item.id, itemName(view, item.name)]));
  const parts = partsOfSale(state, sale.number, pointId);
  const lines = parts.flatMap(({ part }) => part.lines);
  const items = sale.items.map(({ id }) => ({
    name: names.get(id)!,
    packs: sum(lines.filter(({ saleItemId }) => saleItemId === id), ({ kg }) => kg),
  }));
  return {
    ...pointRef(view, pointId),
    packs: sum(lines, ({ kg }) => kg),
    items: items.filter(({ packs }) => packs > 0),
    buyers: parts.map(({ order, part }) => ({
      orderNumber: order.number,
      buyerName: findBuyer(state, order.buyerId).name,
      packs: partKg(part),
      lines: part.lines.map((line) => ({ name: names.get(line.saleItemId)!, packs: line.kg })),
    })),
  };
}
