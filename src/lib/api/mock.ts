import { atTime, now as demoNow } from "../clock";
import { getLocale, type Locale } from "../copy";
import { isValidPhone } from "../format";
import { safeStorage } from "../storage";
import { createSeed, DB_VERSION, dropoffPoints, localize, type Db, type Localized, type StoredOrder, type StoredSale } from "./seed";
import {
  ApiError,
  type BuyerApi,
  type Order,
  type OrderStatus,
  type QuantityChange,
  type Sale,
} from "./types";

// Acts like a server: it keeps its own state, replies slowly and enforces every rule.

const KEY = "agri-demo-db";
const HOLD_MS = 10 * 60_000;
const BANK_MS = 3_000;

/** Rule 7: status only moves forward. The first entry is the normal next step. */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "expired"],
  paid: ["packing"],
  packing: ["on_the_way"],
  on_the_way: ["ready_for_pickup"],
  ready_for_pickup: ["collected", "not_collected"],
  collected: [],
  expired: [],
  not_collected: [],
};

export function moveOrder(order: { status: OrderStatus }, to: OrderStatus): void {
  if (!NEXT[order.status].includes(to)) throw new ApiError("INVALID_STATUS");
  order.status = to;
}

export interface BotMessage {
  id: string;
  type: "paid" | "ready";
  sentAt: number;
  buyerName: string;
  order: Order;
}

/** Things the staff side, the bank and Telegram do. A real backend has no such API. */
export interface DemoApi {
  /** Every sale, oldest post first. */
  getChannelPosts(): Promise<Sale[]>;
  getBotMessages(): Promise<BotMessage[]>;
  /** These return the changed order, or null when no order fits. */
  nextStatus(): Promise<Order | null>;
  markReady(): Promise<Order | null>;
  paymentArrives(): Promise<Order | null>;
  holdEnds(): Promise<Order | null>;
  closeSale(number: string): Promise<Sale>;
  /** Returns the product name, or null when nothing is left. */
  sellOut(saleNumber: string): Promise<string | null>;
}

interface MockOptions {
  storage: Pick<typeof safeStorage, "getItem" | "setItem">;
  now: () => number;
  delay: () => Promise<void>;
  /** The language to reply in. A real backend would read a request header. */
  locale: () => Locale;
}

/** Works without HTTPS, unlike crypto.randomUUID, so phones on a local network can use it. */
function randomToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function createMock({ storage, now, delay, locale }: MockOptions) {
  function load(): Db {
    try {
      const db = JSON.parse(storage.getItem(KEY) ?? "null") as Db | null;
      if (db?.version === DB_VERSION) return db;
    } catch {
      // Damaged data. Start again from the seed.
    }
    return createSeed(now(), randomToken);
  }

  const findOrder = (db: Db, number: string) => {
    const order = db.orders.find((entry) => entry.number === number);
    if (!order) throw new ApiError("NOT_FOUND");
    return order;
  };

  const findSale = (db: Db, number: string) => {
    const sale = db.sales.find((entry) => entry.number === number);
    if (!sale) throw new ApiError("NOT_FOUND");
    return sale;
  };

  const isOpen = (sale: StoredSale) => now() >= sale.openedAt && now() < sale.closesAt;

  // Held kg is counted from unpaid orders, so ending a hold always returns the goods.
  const heldKg = (db: Db, saleNumber: string, productId: string) =>
    db.orders
      .filter((order) => order.saleNumber === saleNumber && order.status === "pending_payment")
      .flatMap((order) => order.items)
      .filter((item) => item.productId === productId)
      .reduce((sum, item) => sum + item.kg, 0);

  /** Rule 6: paying a paid order again changes nothing. */
  function pay(db: Db, order: StoredOrder, paidAt: number) {
    if (order.paidAt !== null) return;
    moveOrder(order, "paid");
    order.paidAt = paidAt;
    const sale = findSale(db, order.saleNumber);
    for (const item of order.items) {
      const product = sale.products.find((entry) => entry.id === item.productId);
      if (product) product.soldKg += item.kg;
    }
  }

  /** The background jobs: confirm bank payments that arrived, then end old holds. */
  function runJobs(db: Db) {
    for (const order of db.orders) {
      if (order.status !== "pending_payment") continue;
      const due = order.paymentDueAt;
      if (due !== null && due <= now() && due < order.holdExpiresAt) pay(db, order, due);
      else if (order.holdExpiresAt <= now()) moveOrder(order, "expired");
    }
  }

  function toSale(db: Db, sale: StoredSale) {
    return {
      ...sale,
      isOpen: isOpen(sale),
      products: sale.products.map(({ soldKg, ...product }) => ({
        ...product,
        leftKg: Math.max(0, product.offeredKg - soldKg - heldKg(db, sale.number, product.id)),
      })),
    };
  }

  function toOrder(stored: StoredOrder) {
    const { paymentDueAt, pickupToken, ...order } = stored;
    void paymentDueAt; // Only the server knows this.
    return { ...order, pickupToken: order.status === "ready_for_pickup" ? pickupToken : null };
  }

  /** One request: wait, load, run due jobs, act, save. Nothing can interrupt the last four. */
  async function request<T>(action: (db: Db) => T): Promise<Localized<T>> {
    await delay();
    const db = load();
    runJobs(db);
    try {
      return localize(action(db), locale());
    } finally {
      storage.setItem(KEY, JSON.stringify(db));
    }
  }

  const newest = (db: Db, statuses: OrderStatus[]) =>
    db.orders
      .filter((order) => statuses.includes(order.status))
      .sort((a, b) => b.number.localeCompare(a.number))
      .at(0);

  /** Moves one normal step. */
  function step(db: Db, order: StoredOrder) {
    if (order.status === "pending_payment") pay(db, order, now());
    else moveOrder(order, NEXT[order.status][0]);
  }

  const buyerApi: BuyerApi = {
    getBuyer: () => request((db) => db.buyer),

    signIn: (buyer) => request((db) => (db.buyer = buyer)),

    getOpenSales: () =>
      request((db) =>
        db.sales
          .filter(isOpen)
          .sort((a, b) => a.closesAt - b.closesAt)
          .map((sale) => toSale(db, sale)),
      ),

    getSale: (number) => request((db) => toSale(db, findSale(db, number))),

    getDropoffPoints: () => request(() => dropoffPoints),

    createOrder: (input) =>
      request((db) => {
        if (!db.buyer) throw new ApiError("NOT_SIGNED_IN");
        const sale = findSale(db, input.saleNumber);
        if (!isOpen(sale)) throw new ApiError("SALE_CLOSED");

        const point = dropoffPoints.find((entry) => entry.id === input.dropoffPointId);
        const ids = new Set(input.items.map((item) => item.productId));
        if (!point || !isValidPhone(input.phone) || ids.size === 0 || ids.size !== input.items.length) {
          throw new ApiError("INVALID_ORDER");
        }

        const products = toSale(db, sale).products;
        const changes: QuantityChange[] = [];
        const items = input.items.map(({ productId, kg }) => {
          // Rule 5: goods from another sale are not found here.
          const product = products.find((entry) => entry.id === productId);
          if (!product || !Number.isInteger(kg) || kg <= 0) throw new ApiError("INVALID_ORDER");
          if (kg > product.leftKg) {
            changes.push({ productId, name: product.name[locale()], wantedKg: kg, leftKg: product.leftKg });
          }
          return { productId, name: product.name, kg, pricePerKg: product.pricePerKg };
        });
        if (changes.length > 0) throw new ApiError("NOT_ENOUGH_LEFT", changes);

        const order: StoredOrder = {
          number: String(db.nextOrderNumber++).padStart(4, "0"),
          saleNumber: sale.number,
          saleName: sale.name,
          items,
          totalKg: items.reduce((sum, item) => sum + item.kg, 0),
          total: items.reduce((sum, item) => sum + item.kg * item.pricePerKg, 0),
          dropoffPoint: point,
          phone: input.phone,
          pickupDate: sale.pickupDate,
          status: "pending_payment",
          holdExpiresAt: now() + HOLD_MS,
          paidAt: null,
          paymentDueAt: null,
          pickupToken: randomToken(),
        };
        db.orders.push(order);
        return toOrder(order);
      }),

    getOrders: () =>
      request((db) =>
        db.orders
          .filter((order) => order.status !== "expired")
          .sort((a, b) => b.number.localeCompare(a.number))
          .map(toOrder),
      ),

    getOrder: (number) => request((db) => toOrder(findOrder(db, number))),

    startPayment: (orderNumber) =>
      request((db) => {
        const order = findOrder(db, orderNumber);
        if (order.status === "pending_payment") order.paymentDueAt ??= now() + BANK_MS;
      }),
  };

  const demoApi: DemoApi = {
    getChannelPosts: () =>
      request((db) =>
        [...db.sales].sort((a, b) => a.openedAt - b.openedAt).map((sale) => toSale(db, sale)),
      ),

    // Worked out from the orders, so no order can ever get the same message twice.
    getBotMessages: () =>
      request((db) => {
        const buyer = db.buyer;
        if (!buyer?.canMessage) return [];
        return db.orders
          .flatMap((stored) => {
            const order = toOrder(stored);
            if (order.paidAt === null) return [];
            const base = { buyerName: buyer.name, order };
            const paid = {
              ...base, id: `${order.number}-paid`, type: "paid" as const, sentAt: order.paidAt,
            };
            const wasReady = ["ready_for_pickup", "collected", "not_collected"].includes(order.status);
            if (!wasReady) return [paid];
            return [
              paid,
              { ...base, id: `${order.number}-ready`, type: "ready" as const, sentAt: atTime(order.pickupDate, 0, 14) },
            ];
          })
          .sort((a, b) => a.sentAt - b.sentAt);
      }),

    nextStatus: () =>
      request((db) => {
        const order = newest(db, [
          "pending_payment", "paid", "packing", "on_the_way", "ready_for_pickup",
        ]);
        if (!order) return null;
        step(db, order);
        return toOrder(order);
      }),

    markReady: () =>
      request((db) => {
        const order = newest(db, ["paid", "packing", "on_the_way"]);
        if (!order) return null;
        while (order.status !== "ready_for_pickup") step(db, order);
        return toOrder(order);
      }),

    paymentArrives: () =>
      request((db) => {
        const order = newest(db, ["pending_payment"]);
        if (!order) return null;
        pay(db, order, now());
        return toOrder(order);
      }),

    holdEnds: () =>
      request((db) => {
        const order = newest(db, ["pending_payment"]);
        if (!order) return null;
        order.holdExpiresAt = now();
        moveOrder(order, "expired");
        return toOrder(order);
      }),

    closeSale: (number) =>
      request((db) => {
        const sale = findSale(db, number);
        sale.closesAt = Math.min(sale.closesAt, now());
        return toSale(db, sale);
      }),

    sellOut: (saleNumber) =>
      request((db) => {
        const sale = findSale(db, saleNumber);
        const target = toSale(db, sale).products.find((product) => product.leftKg > 0);
        const stored = sale.products.find((product) => product.id === target?.id);
        if (!target || !stored) return null;
        stored.soldKg += target.leftKg;
        return target.name;
      }),
  };

  return {
    buyerApi,
    demoApi,
    reset: () => storage.setItem(KEY, JSON.stringify(createSeed(now(), randomToken))),
  };
}

export const mock = createMock({
  storage: safeStorage,
  now: demoNow,
  locale: getLocale,
  delay: () => new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 300)),
});
