import type {
  DeliveryStatus,
  IsoDate,
  Item,
  Kg,
  PartStatus,
  PaymentMethod,
  Permission,
  Riel,
  SaleDetail,
  Scope,
} from "@agri/api";
import type { Clock } from "./clock";
import { Failure } from "./errors";

// Everything the mock remembers for one session. Times are milliseconds on the mock clock.
// The answers are worked out from this in views/, so change the state and every endpoint follows.

/** Kept in both languages. Accept-Language picks one. */
export interface Text {
  km: string;
  en: string;
}

export interface Role {
  name: Text;
  permissions: Partial<Record<Permission, Scope>>;
}

export interface StoredStaff {
  name: string;
  username: string;
  role: string;
  pointIds: string[];
  /** False gives ACCOUNT_NOT_SET_UP. */
  active: boolean;
}

export interface StoredBuyer {
  id: string;
  name: string;
  username: string | null;
  phone: string | null;
  defaultPointId: string | null;
  locale: "km" | "en";
  /** False makes the bot's messages fail. */
  canMessage: boolean;
}

export interface StoredProvince {
  id: string;
  name: Text;
}

export interface StoredPoint {
  id: string;
  /** What staff see. */
  shortName: Text;
  /** What buyers see. */
  name: Text;
  address: Text;
  hours: Text;
  mapUrl: string;
}

/** Only the Khmer name is needed. */
export interface ItemName {
  km: string;
  en: string | null;
}

/** The address of the photo comes from its key, see photos.ts. */
export interface StoredItem extends Omit<Item, "nameKm" | "nameEn" | "photoUrl"> {
  name: ItemName;
}

/** The sale's own status. While it is closed, the API shows the step of its deliveries instead: see shownStatus(). */
export type SaleStep = "draft" | "open" | "closed" | "completed";

/** Name, photo and price are copied when the sale opens, so editing an item never changes a sale. */
export interface StoredSaleItem {
  id: string;
  itemId: string;
  name: ItemName;
  photoKey: string | null;
  pricePerKg: Riel;
  /** Typed for this sale only. Then the price of the item does not matter. */
  ownPrice?: Riel;
  offeredKg: Kg;
  /** Never more than offeredKg. */
  orderedKg: Kg;
}

// `status` is readonly in the next three, so only move() can change it.

export interface StoredSale {
  number: string;
  name: Text;
  provinceId: string;
  readonly status: SaleStep;
  sellingDate: IsoDate;
  /** In Cambodia, such as "15:00". */
  closingTime: string;
  version: number;
  /** Null for a draft. */
  channelPost: SaleDetail["channelPost"];
  items: StoredSaleItem[];
}

/** One sale at one drop-off point. Made when the sale closes. */
export interface StoredDelivery {
  saleNumber: string;
  pointId: string;
  readonly status: DeliveryStatus;
  expectedPacks: number;
  receivedPacks: number | null;
  arrivedAt: number | null;
  arrivedBy: string | null;
  finishedAt: number | null;
  finishedBy: string | null;
  /** Every step, also the ones nobody pressed. */
  events: { status: DeliveryStatus; automatic: boolean; at: number; by: string }[];
}

/** The goods of one sale in an order. Each part arrives and is paid for by itself. */
export interface StoredPart {
  id: string;
  saleNumber: string;
  readonly status: PartStatus;
  lines: { saleItemId: string; kg: Kg; pricePerKg: Riel }[];
  readyAt: number | null;
  paymentId: string | null;
}

export interface StoredOrder {
  number: string;
  buyerId: string;
  pointId: string;
  phone: string;
  placedAt: number;
  /** The text in the pickup QR code. */
  pickupToken: string;
  /** Idempotency-Key. */
  key: string | null;
  parts: StoredPart[];
}

/** One payment can cover parts from more than one sale. */
export interface StoredPayment {
  id: string;
  orderNumber: string;
  pointId: string;
  method: PaymentMethod;
  amount: Riel;
  takenAt: number;
  takenBy: string;
  /** Idempotency-Key. */
  key: string | null;
}

/** A message from the bot to a buyer. */
export interface StoredMessage {
  /** "ready:<part id>" or "paid:<payment id>". Two messages never have the same key. */
  key: string;
  type: "ready" | "paid";
  buyerId: string;
  orderNumber: string;
  at: number;
  failed: boolean;
}

export interface State {
  clock: Clock;
  roles: Record<string, Role>;
  /** By token. The mock's token is also easy to read, such as "dropoff-sen-sok". */
  staff: Record<string, StoredStaff>;
  /** The id is also the token. */
  buyers: StoredBuyer[];
  provinces: StoredProvince[];
  points: StoredPoint[];
  items: StoredItem[];
  sales: StoredSale[];
  deliveries: StoredDelivery[];
  orders: StoredOrder[];
  payments: StoredPayment[];
  messages: StoredMessage[];
  /** For the next code or number. A deleted draft's number is not used again. */
  next: { item: number; sale: number; order: number };
}

// ---------- Status changes (SRS 7) ----------

const NEXT = {
  sale: {
    draft: ["open"],
    open: ["closed"],
    closed: ["completed"],
    completed: [],
  } satisfies Record<SaleStep, SaleStep[]>,
  delivery: {
    waiting_goods: ["packing"],
    packing: ["on_the_way"],
    on_the_way: ["arrived"],
    arrived: ["ready_for_pickup"],
    ready_for_pickup: ["finished"],
    finished: [],
    skipped: [],
  } satisfies Record<DeliveryStatus, DeliveryStatus[]>,
  part: {
    ordered: ["ready_for_pickup"],
    ready_for_pickup: ["paid", "not_collected"],
    paid: [],
    not_collected: [],
  } satisfies Record<PartStatus, PartStatus[]>,
};

interface Statuses {
  sale: SaleStep;
  delivery: DeliveryStatus;
  part: PartStatus;
}

/** The only way to change a status. A step that is not in the SRS gives 409 INVALID_STATUS. */
export function move<K extends keyof Statuses>(kind: K, record: { readonly status: Statuses[K] }, to: Statuses[K]): void {
  const allowed: Record<string, string[]> = NEXT[kind];
  if (!allowed[record.status].includes(to)) throw new Failure("INVALID_STATUS", { status: record.status });
  (record as { status: Statuses[K] }).status = to;
}

/** For an action that only makes sense in some statuses. */
export function requireStatus<S extends string>(record: { readonly status: S }, ...allowed: S[]): void {
  if (!allowed.includes(record.status)) throw new Failure("INVALID_STATUS", { status: record.status });
}

// ---------- Finding things ----------

function found<T>(value: T | undefined): T {
  if (value === undefined) throw new Failure("NOT_FOUND");
  return value;
}

export const findItem = (state: State, id: string) => found(state.items.find((item) => item.id === id));
export const findSale = (state: State, number: string) => found(state.sales.find((sale) => sale.number === number));
export const findPoint = (state: State, id: string) => found(state.points.find((point) => point.id === id));
export const findBuyer = (state: State, id: string) => found(state.buyers.find((buyer) => buyer.id === id));
export const findOrder = (state: State, number: string) => found(state.orders.find((order) => order.number === number));
export const findDelivery = (state: State, saleNumber: string, pointId: string) =>
  found(state.deliveries.find((delivery) => delivery.saleNumber === saleNumber && delivery.pointId === pointId));

/** Every order part of a sale, with its order. Give a point to get only that point's. */
export const partsOfSale = (state: State, saleNumber: string, pointId?: string) =>
  state.orders
    .filter((order) => pointId === undefined || order.pointId === pointId)
    .flatMap((order) => order.parts.filter((part) => part.saleNumber === saleNumber).map((part) => ({ order, part })));

// ---------- Small sums ----------

export const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((total, row) => total + value(row), 0);
export const partKg = (part: StoredPart): Kg => sum(part.lines, (line) => line.kg);
export const partAmount = (part: StoredPart): Riel => sum(part.lines, (line) => line.kg * line.pricePerKg);

/** Adds a bot message once, however often it is asked for. */
export function addMessage(state: State, message: Omit<StoredMessage, "at" | "failed">): void {
  if (state.messages.some(({ key }) => key === message.key)) return;
  const failed = !findBuyer(state, message.buyerId).canMessage;
  state.messages.push({ ...message, at: state.clock.now(), failed });
}
