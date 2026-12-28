import { atTime } from "@agri/shared";
import type { Buyer, OrderStatus } from "./types";

/** Text the server keeps in both languages. */
export interface Text {
  km: string;
  en: string;
}

/** The same data with each Text replaced by one language. */
export type Localized<T> = T extends Text
  ? string
  : T extends object
    ? { [K in keyof T]: Localized<T[K]> }
    : T;

export function localize<T>(value: T, locale: keyof Text): Localized<T> {
  const pick = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(pick);
    if (typeof input !== "object" || input === null) return input;
    if ("km" in input && "en" in input) return (input as Text)[locale];
    return Object.fromEntries(Object.entries(input).map(([key, entry]) => [key, pick(entry)]));
  };
  return pick(value) as Localized<T>;
}

export interface StoredProduct {
  id: string;
  name: Text;
  image: string;
  pricePerKg: number;
  offeredKg: number;
  soldKg: number;
}

export interface StoredSale {
  number: string;
  name: Text;
  province: Text;
  openedAt: number;
  closesAt: number;
  pickupDate: number;
  products: StoredProduct[];
}

export interface StoredPoint {
  id: string;
  name: Text;
  address: Text;
  hours: Text;
  mapUrl: string;
}

export interface StoredOrder {
  number: string;
  saleNumber: string;
  saleName: Text;
  items: { productId: string; name: Text; kg: number; pricePerKg: number }[];
  totalKg: number;
  total: number;
  dropoffPoint: StoredPoint;
  phone: string;
  pickupDate: number;
  status: OrderStatus;
  holdExpiresAt: number;
  paidAt: number | null;
  pickupToken: string;
  /** When the simulated bank payment will arrive. */
  paymentDueAt: number | null;
}

/** Raise this whenever the mock data changes, so browsers drop the old copy they saved. */
export const DB_VERSION = 4;

export interface Db {
  version: number;
  buyer: Buyer | null;
  sales: StoredSale[];
  orders: StoredOrder[];
  nextOrderNumber: number;
}

// The places are real. The opening hours are samples.
const hours = { km: "08:00 ដល់ 18:00 (គំរូ)", en: "08:00 to 18:00 (sample)" };
const phnomPenh = { km: "ភ្នំពេញ", en: "Phnom Penh" };

export const dropoffPoints: StoredPoint[] = [
  {
    id: "dp_1",
    name: { km: "ធនាគារជាតិនៃកម្ពុជា សែនសុខ", en: "National Bank of Cambodia, Sen Sok" },
    address: phnomPenh,
    hours,
    mapUrl: "https://maps.app.goo.gl/joWVpuWPZk8eP8n68",
  },
  {
    id: "dp_2",
    name: { km: "ធនាគារជាតិនៃកម្ពុជា (សាខាភ្នំពេញ)", en: "National Bank of Cambodia (Phnom Penh branch)" },
    address: phnomPenh,
    hours,
    mapUrl: "https://maps.app.goo.gl/kknZKZadZzeoBaW3A",
  },
];

const names = {
  "morning-glory": { km: "ត្រកួន", en: "Morning glory" },
  "long-beans": { km: "សណ្ដែកកួរ", en: "Long beans" },
  cucumber: { km: "ត្រសក់", en: "Cucumber" },
  eggplant: { km: "ត្រប់", en: "Eggplant" },
  pumpkin: { km: "ល្ពៅ", en: "Pumpkin" },
};

const saleNames = {
  mixed: { km: "បន្លែចម្រុះ", en: "Mixed vegetables" },
  cucumberPumpkin: { km: "ត្រសក់ និងល្ពៅ", en: "Cucumber and pumpkin" },
  gloryBeans: { km: "ត្រកួន និងសណ្ដែកកួរ", en: "Morning glory and beans" },
};

const provinces = {
  kampongThom: { km: "កំពង់ធំ", en: "Kampong Thom" },
  battambang: { km: "បាត់ដំបង", en: "Battambang" },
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
        name: saleNames.mixed,
        province: provinces.kampongThom,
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
        name: saleNames.cucumberPumpkin,
        province: provinces.battambang,
        openedAt: atTime(now, 0, 8, 5),
        closesAt: atTime(now, 0, 16),
        pickupDate: atTime(now, 1),
        products: [product("cucumber", 2600, 90, 40), product("pumpkin", 2100, 70, 30)],
      },
      {
        number: "SO-0023",
        name: saleNames.gloryBeans,
        province: provinces.kampongThom,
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
        saleName: saleNames.gloryBeans,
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
        saleName: saleNames.mixed,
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
