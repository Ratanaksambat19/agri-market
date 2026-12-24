import { atTime } from "../clock";
import type { Buyer, DropoffPoint, Order } from "./types";

export interface StoredProduct {
  id: string;
  name: string;
  image: string;
  pricePerKg: number;
  offeredKg: number;
  soldKg: number;
}

export interface StoredSale {
  number: string;
  name: string;
  province: string;
  openedAt: number;
  closesAt: number;
  pickupDate: number;
  products: StoredProduct[];
}

export interface StoredOrder extends Omit<Order, "pickupToken"> {
  pickupToken: string;
  /** When the simulated bank payment will arrive. */
  paymentDueAt: number | null;
}

/** Raise this whenever the mock data changes, so browsers drop the old copy they saved. */
export const DB_VERSION = 2;

export interface Db {
  version: number;
  buyer: Buyer | null;
  sales: StoredSale[];
  orders: StoredOrder[];
  nextOrderNumber: number;
}

export const dropoffPoints: DropoffPoint[] = [1, 2].map((number) => ({
  id: `dp_${number}`,
  number,
  name: `Drop-off point ${number}`,
  address: "Sample address, Phnom Penh",
  hours: "08:00 to 18:00 (sample)",
}));

const names = {
  "morning-glory": "Morning glory",
  "long-beans": "Long beans",
  cucumber: "Cucumber",
  eggplant: "Eggplant",
  pumpkin: "Pumpkin",
};
type ProductId = keyof typeof names;

const product = (id: ProductId, pricePerKg: number, offeredKg: number, leftKg: number): StoredProduct => ({
  id,
  name: names[id],
  image: `/products/${id}.webp`,
  pricePerKg,
  offeredKg,
  soldKg: offeredKg - leftKg,
});

const item = (id: ProductId, kg: number, pricePerKg: number) => ({
  productId: id,
  name: names[id],
  kg,
  pricePerKg,
});

/** All mock data, relative to the demo clock. */
export function createSeed(now: number, token: () => string): Db {
  return {
    version: DB_VERSION,
    buyer: null,
    nextOrderNumber: 147,
    sales: [
      {
        number: "SO-0024",
        name: "Mixed vegetables",
        province: "Kampong Thom",
        openedAt: atTime(now, 0, 8, 10),
        closesAt: atTime(now, 0, 15),
        pickupDate: atTime(now, 1),
        products: [
          product("morning-glory", 3000, 60, 22),
          product("long-beans", 4500, 40, 18),
          product("cucumber", 2500, 80, 39),
          product("eggplant", 3500, 50, 33),
          product("pumpkin", 2000, 70, 58),
        ],
      },
      {
        number: "SO-0025",
        name: "Cucumber and pumpkin",
        province: "Battambang",
        openedAt: atTime(now, 0, 8, 5),
        closesAt: atTime(now, 0, 16),
        pickupDate: atTime(now, 1),
        products: [product("cucumber", 2600, 90, 40), product("pumpkin", 2100, 70, 30)],
      },
      {
        number: "SO-0023",
        name: "Morning glory and beans",
        province: "Kampong Thom",
        openedAt: atTime(now, -1, 8, 10),
        closesAt: atTime(now, -1, 15),
        pickupDate: atTime(now, 0),
        // The brief gives no quantities for this sale, so these are samples.
        products: [product("morning-glory", 3000, 50, 6), product("long-beans", 4500, 40, 4)],
      },
    ],
    orders: [
      {
        number: "0131",
        saleNumber: "SO-0023",
        saleName: "Morning glory and beans",
        items: [item("morning-glory", 1, 3000), item("long-beans", 1, 4500)],
        totalKg: 2,
        total: 7500,
        dropoffPoint: dropoffPoints[0],
        phone: "",
        pickupDate: atTime(now, 0),
        status: "on_the_way",
        holdExpiresAt: atTime(now, -1, 11, 30),
        paidAt: atTime(now, -1, 11, 20),
        paymentDueAt: null,
        pickupToken: token(),
      },
      {
        number: "0098",
        saleNumber: "SO-0019",
        saleName: "Mixed vegetables",
        items: [item("morning-glory", 3, 3000)],
        totalKg: 3,
        total: 9000,
        dropoffPoint: dropoffPoints[0],
        phone: "",
        pickupDate: atTime(now, -3),
        status: "collected",
        holdExpiresAt: atTime(now, -4, 10, 25),
        paidAt: atTime(now, -4, 10, 15),
        paymentDueAt: null,
        pickupToken: token(),
      },
    ],
  };
}
