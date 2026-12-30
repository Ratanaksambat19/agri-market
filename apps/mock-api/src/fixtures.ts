import type { DeliveryStatus } from "@agri/api";
import { addDays, isoDate, onDate, realNow, startClock } from "./clock";
import { SO_0027, SO_0029, SO_0030, SO_0031, SO_0032, type OrderRow } from "./fixtureOrders";
import type {
  Role,
  State,
  StoredBuyer,
  StoredDelivery,
  StoredItem,
  StoredMessage,
  StoredOrder,
  StoredPart,
  StoredPayment,
  StoredPoint,
  StoredProvince,
  StoredSaleItem,
  StoredStaff,
  Text,
} from "./state";
import { partAmount, partsOfSale, sum } from "./state";

// The sample data in Appendix C of the task list. Dates move with today, and today is its 28 December.

/** The day counts from today. */
export const SCENARIOS = {
  day1: { day: 0, time: "11:40" },
  "day1-closed": { day: 0, time: "16:05" },
  day2: { day: 1, time: "12:30" },
  "day2-pickup": { day: 1, time: "13:40" },
  "day2-finish": { day: 1, time: "17:30" },
  empty: { day: 0, time: "08:00" },
} as const satisfies Record<string, { day: number; time: string }>;

export type Scenario = keyof typeof SCENARIOS;

const text = (km: string, en: string): Text => ({ km, en });

// ---------- People (SRS 4.3) ----------

const ROLES = {
  distributor: {
    name: text("តំណាងចែកចាយ", "Distributor"),
    permissions: {
      "ITEMS.VIEW": "ALL",
      "ITEMS.CREATE": "ALL",
      "ITEMS.EDIT": "ALL",
      "SALES.VIEW": "ALL",
      "SALES.CREATE": "ALL",
      "SALES.EDIT": "ALL",
      "SALES.PUBLISH": "ALL",
      "SALES.SET_CLOSING": "ALL",
      "ORDERS.VIEW": "ALL",
      "ORDERS.EXPORT": "ALL",
      "DELIVERY.VIEW": "ALL",
      "DELIVERY.ARRIVE": "ASSIGNED_POINTS",
      "DELIVERY.HANDOVER": "ASSIGNED_POINTS",
    },
  },
  dropoff_staff: {
    name: text("បុគ្គលិកចំណុចទទួល", "Drop-off staff"),
    permissions: {
      "DELIVERY.VIEW": "ASSIGNED_POINTS",
      "DELIVERY.ARRIVE": "ASSIGNED_POINTS",
      "DELIVERY.HANDOVER": "ASSIGNED_POINTS",
    },
  },
  viewer: {
    name: text("អ្នកមើល (សាកល្បង)", "Viewer (test only)"),
    permissions: { "ITEMS.VIEW": "ALL", "SALES.VIEW": "ALL", "ORDERS.VIEW": "ALL", "DELIVERY.VIEW": "ALL" },
  },
} satisfies Record<string, Role>;

const person = (name: string, role: keyof typeof ROLES, ...pointIds: string[]): StoredStaff => ({
  name,
  username: name.toLowerCase(),
  role,
  pointIds,
  active: true,
});

/** The token of each test person. */
export const STAFF = {
  distributor: person("Vichea", "distributor"),
  "distributor-sen-sok": person("Sokunthea", "distributor", "sen_sok"),
  "dropoff-sen-sok": person("Sophea", "dropoff_staff", "sen_sok"),
  "dropoff-both": person("Chenda", "dropoff_staff", "sen_sok", "phnom_penh"),
  viewer: person("Ratha", "viewer"),
} satisfies Record<string, StoredStaff>;

// ---------- Places and items ----------

const PROVINCES = [
  { id: "battambang", name: text("បាត់ដំបង", "Battambang") },
  { id: "kampong_cham", name: text("កំពង់ចាម", "Kampong Cham") },
  { id: "kampong_thom", name: text("កំពង់ធំ", "Kampong Thom") },
  { id: "kampot", name: text("កំពត", "Kampot") },
  { id: "kandal", name: text("កណ្ដាល", "Kandal") },
  { id: "pursat", name: text("ពោធិ៍សាត់", "Pursat") },
  { id: "siem_reap", name: text("សៀមរាប", "Siem Reap") },
  { id: "takeo", name: text("តាកែវ", "Takeo") },
] satisfies StoredProvince[];

// The places are real. The opening hours are samples.
const HOURS = text("08:00 ដល់ 18:00 (គំរូ)", "08:00 to 18:00 (sample)");
const PHNOM_PENH = text("ភ្នំពេញ", "Phnom Penh");

const POINTS = [
  {
    id: "sen_sok",
    shortName: text("សែនសុខ", "Sen Sok"),
    name: text("ធនាគារជាតិនៃកម្ពុជា សែនសុខ", "National Bank of Cambodia, Sen Sok"),
    address: PHNOM_PENH,
    hours: HOURS,
    mapUrl: "https://maps.app.goo.gl/joWVpuWPZk8eP8n68",
  },
  {
    id: "phnom_penh",
    shortName: text("សាខាភ្នំពេញ", "Phnom Penh branch"),
    name: text("ធនាគារជាតិនៃកម្ពុជា (សាខាភ្នំពេញ)", "National Bank of Cambodia (Phnom Penh branch)"),
    address: PHNOM_PENH,
    hours: HOURS,
    mapUrl: "https://maps.app.goo.gl/kknZKZadZzeoBaW3A",
  },
] satisfies StoredPoint[];

/** The key of a sample photo. photos.ts turns it into an address. */
const photo = (file: string) => `products/${file}`;

const ITEMS = [
  { id: "it_1", code: "VEG-001", name: text("ត្រកួន", "Morning glory"), photoKey: photo("morning-glory"), pricePerKg: 3_000, usualKg: 60, hidden: false },
  { id: "it_2", code: "VEG-002", name: text("សណ្ដែកកួរ", "Long beans"), photoKey: photo("long-beans"), pricePerKg: 4_500, usualKg: 40, hidden: false },
  { id: "it_3", code: "VEG-003", name: text("ត្រសក់", "Cucumber"), photoKey: photo("cucumber"), pricePerKg: 2_500, usualKg: 80, hidden: false },
  { id: "it_4", code: "VEG-004", name: text("ត្រប់", "Eggplant"), photoKey: photo("eggplant"), pricePerKg: 3_500, usualKg: 50, hidden: false },
  { id: "it_5", code: "VEG-005", name: text("ល្ពៅ", "Pumpkin"), photoKey: photo("pumpkin"), pricePerKg: 2_000, usualKg: 70, hidden: false },
  { id: "it_6", code: "VEG-006", name: text("ប៉េងប៉ោះ", "Tomato"), photoKey: null, pricePerKg: 4_000, usualKg: 45, hidden: false },
] satisfies StoredItem[];

type ItemId = (typeof ITEMS)[number]["id"];

const saleItem = (id: string, itemId: ItemId, offeredKg: number, pricePerKg?: number): StoredSaleItem => {
  const item = ITEMS.find((one) => one.id === itemId)!;
  return { id, itemId, name: item.name, photoKey: item.photoKey, pricePerKg: pricePerKg ?? item.pricePerKg, offeredKg, orderedKg: 0 };
};

// ---------- Sales ----------

interface Arrival {
  arrived: string;
  by: string;
  /** Packs that did not come. */
  missing?: number;
  /** Null when pickup is still going on at the end of the last scenario. */
  finished: string | null;
}

interface SaleRow {
  number: string;
  name: Text;
  provinceId: (typeof PROVINCES)[number]["id"];
  /** 0 is today, and -1 is yesterday. Pickup is the day after. */
  sellingDay: number;
  closingTime: string;
  items: StoredSaleItem[];
  orders: readonly OrderRow[];
  arrivals: Record<string, Arrival>;
}

const SALES = [
  {
    number: "SO-0027",
    name: text("បន្លែចម្រុះ", "Mixed vegetables"),
    provinceId: "battambang",
    sellingDay: -4,
    closingTime: "15:00",
    items: [
      saleItem("si_9", "it_1", 30),
      saleItem("si_10", "it_2", 20),
      saleItem("si_11", "it_3", 40),
      saleItem("si_12", "it_4", 20),
      saleItem("si_13", "it_5", 20),
    ],
    orders: SO_0027,
    arrivals: {
      sen_sok: { arrived: "09:30", by: "Sophea", finished: "17:05" },
      phnom_penh: { arrived: "09:50", by: "Chenda", finished: "17:15" },
    },
  },
  {
    number: "SO-0029",
    name: text("ត្រប់ និងល្ពៅ", "Eggplant and pumpkin"),
    provinceId: "kampong_thom",
    sellingDay: -2,
    closingTime: "15:00",
    items: [saleItem("si_14", "it_4", 45), saleItem("si_15", "it_5", 55)],
    orders: SO_0029,
    arrivals: {
      sen_sok: { arrived: "09:12", by: "Sophea", finished: "17:00" },
      phnom_penh: { arrived: "09:40", by: "Chenda", finished: "17:20" },
    },
  },
  {
    number: "SO-0030",
    name: text("ត្រកួន និងសណ្ដែកកួរ", "Morning glory and long beans"),
    provinceId: "kampong_thom",
    sellingDay: -1,
    closingTime: "15:00",
    items: [saleItem("si_16", "it_1", 50), saleItem("si_17", "it_2", 40)],
    orders: SO_0030,
    arrivals: {
      sen_sok: { arrived: "09:20", by: "Sophea", finished: "17:10" },
      phnom_penh: { arrived: "09:45", by: "Chenda", missing: 1, finished: "17:20" },
    },
  },
  {
    number: "SO-0031",
    name: text("បន្លែចម្រុះ", "Mixed vegetables"),
    provinceId: "kampong_thom",
    sellingDay: 0,
    closingTime: "15:00",
    items: [
      saleItem("si_1", "it_1", 60),
      saleItem("si_2", "it_2", 40),
      saleItem("si_3", "it_3", 80),
      saleItem("si_4", "it_4", 50),
      saleItem("si_5", "it_5", 70),
    ],
    orders: SO_0031,
    arrivals: {
      sen_sok: { arrived: "12:55", by: "Sophea", finished: null },
      phnom_penh: { arrived: "14:05", by: "Chenda", finished: "17:15" },
    },
  },
  {
    number: "SO-0032",
    name: text("ត្រសក់ និងល្ពៅ", "Cucumber and pumpkin"),
    provinceId: "battambang",
    sellingDay: 0,
    closingTime: "16:00",
    items: [saleItem("si_7", "it_3", 90, 2_600), saleItem("si_8", "it_5", 70, 2_100)],
    orders: SO_0032,
    arrivals: {
      sen_sok: { arrived: "12:10", by: "Sophea", finished: "17:00" },
      phnom_penh: { arrived: "12:10", by: "Chenda", finished: "17:05" },
    },
  },
] satisfies SaleRow[];

/** Not opened yet. Its selling day is the day of the scenario, so it can be opened in every one. */
const DRAFT = {
  number: "SO-0033",
  name: text("សណ្ដែកកួរ", "Long beans"),
  provinceId: "kampong_thom",
  closingTime: "18:00",
  items: [saleItem("si_6", "it_2", 40)],
};

// ---------- Building one scenario ----------

/** Everything that has happened by the time of the scenario. */
export function createState(scenario: Scenario): State {
  const { day, time } = SCENARIOS[scenario];
  const today = isoDate(realNow());
  const date = addDays(today, day);
  const now = onDate(date, time);
  const isEmpty = scenario === "empty";

  const state: State = {
    clock: startClock(now),
    roles: structuredClone(ROLES),
    staff: structuredClone(STAFF),
    buyers: createBuyers(isEmpty),
    provinces: PROVINCES,
    points: POINTS,
    items: isEmpty ? [] : structuredClone(ITEMS),
    sales: [],
    deliveries: [],
    orders: [],
    payments: [],
    messages: [],
    next: { item: 1, sale: 1, order: 1 },
  };
  if (isEmpty) return state;

  for (const row of SALES) addSale(state, row, today, now);
  state.sales.push({
    ...structuredClone(DRAFT),
    status: "draft",
    sellingDate: date,
    version: 1,
    channelPost: null,
  });
  state.orders.sort((a, b) => a.number.localeCompare(b.number));
  state.next = { item: 7, sale: 34, order: state.orders.length + 1 };
  return state;
}

function createBuyers(isNew: boolean): StoredBuyer[] {
  const names = [...new Set(SALES.flatMap(({ orders }) => orders.map(([, name]) => name)))].sort();
  return names.map((name, index) => ({
    id: name.toLowerCase(),
    name,
    username: name.toLowerCase(),
    // Dara's number is the one in the SRS. The others look made up, so nobody calls a real person.
    phone: isNew ? null : name === "Dara" ? "+85512345678" : `+855120000${String(index + 10)}`,
    defaultPointId: isNew ? null : "sen_sok",
    locale: "km",
    // Mealea blocked the bot, so her pickup row shows "Message not delivered".
    canMessage: !isNew && name !== "Mealea",
  }));
}

function addSale(state: State, row: SaleRow, today: string, now: number) {
  const sellingDate = addDays(today, row.sellingDay);
  const pickupDate = addDays(sellingDate, 1);
  const items = structuredClone(row.items);
  const isClosed = onDate(sellingDate, row.closingTime) <= now;

  for (const order of row.orders) {
    // Order 0147 is placed at the exact time of day1, so there it is still to come.
    if (onDate(sellingDate, order[3]) < now) addOrder(state, row, items, order, sellingDate, pickupDate, now);
  }
  const deliveries = isClosed
    ? state.points.map(({ id }) => createDelivery(state, row.number, id, row.arrivals[id], pickupDate, now))
    : [];
  state.deliveries.push(...deliveries);
  state.sales.push({
    number: row.number,
    name: row.name,
    provinceId: row.provinceId,
    status: !isClosed ? "open" : deliveries.every(({ status }) => status === "finished") ? "completed" : "closed",
    sellingDate,
    closingTime: row.closingTime,
    version: 2,
    channelPost: "sent",
    items,
  });
}

function addOrder(
  state: State,
  { number: saleNumber, arrivals }: SaleRow,
  items: StoredSaleItem[],
  [number, name, pointId, placed, kg, collected, method]: OrderRow,
  sellingDate: string,
  pickupDate: string,
  now: number,
) {
  const buyer = state.buyers.find((one) => one.name === name)!;
  const { arrived, finished, by } = arrivals[pointId];
  const readyAt = onDate(pickupDate, arrived);
  const paidAt = collected === null ? Infinity : onDate(pickupDate, collected);

  const lines = items.flatMap((item, index) => {
    if (kg[index] === 0) return [];
    item.orderedKg += kg[index];
    return [{ saleItemId: item.id, kg: kg[index], pricePerKg: item.pricePerKg }];
  });
  const status = paidAt <= now
    ? "paid"
    : finished !== null && onDate(pickupDate, finished) <= now
      ? "not_collected"
      : readyAt <= now
        ? "ready_for_pickup"
        : "ordered";
  const part: StoredPart = {
    id: `op_${number}_${saleNumber.slice(3)}`,
    saleNumber,
    status,
    lines,
    readyAt: readyAt <= now ? readyAt : null,
    paymentId: null,
  };

  // An order that is in two sales has the same number in both tables.
  let order = state.orders.find((one) => one.number === number);
  if (!order) {
    order = createOrder(number, buyer, pointId, onDate(sellingDate, placed));
    state.orders.push(order);
  }
  order.parts.push(part);

  const message = { buyerId: buyer.id, orderNumber: number, failed: !buyer.canMessage };
  if (part.readyAt !== null) state.messages.push({ ...message, key: `ready:${part.id}`, type: "ready", at: readyAt } satisfies StoredMessage);
  if (status !== "paid" || method === undefined) return;

  // Parts collected at the same time are one payment.
  let payment = state.payments.find((one) => one.orderNumber === number && one.takenAt === paidAt);
  if (!payment) {
    const count = state.payments.filter((one) => one.orderNumber === number).length;
    payment = { id: `pay_${number}_${count + 1}`, orderNumber: number, pointId, method, amount: 0, takenAt: paidAt, takenBy: by, key: null } satisfies StoredPayment;
    state.payments.push(payment);
    state.messages.push({ ...message, key: `paid:${payment.id}`, type: "paid", at: paidAt } satisfies StoredMessage);
  }
  payment.amount += partAmount(part);
  part.paymentId = payment.id;
}

const createOrder = (number: string, buyer: StoredBuyer, pointId: string, placedAt: number): StoredOrder => ({
  number,
  buyerId: buyer.id,
  pointId,
  phone: buyer.phone ?? "",
  placedAt,
  // The real one is random. This one is easy to use in a test, such as ?scan=mock-pickup-0147.
  pickupToken: `mock-pickup-${number}`,
  key: null,
  parts: [],
});

function createDelivery(
  state: State,
  saleNumber: string,
  pointId: string,
  { arrived, by, missing = 0, finished }: Arrival,
  pickupDate: string,
  now: number,
): StoredDelivery {
  const arrivedAt = onDate(pickupDate, arrived);
  const finishedAt = finished === null ? Infinity : onDate(pickupDate, finished);
  const expectedPacks = sum(partsOfSale(state, saleNumber, pointId), ({ part }) => sum(part.lines, (line) => line.kg));
  const steps: DeliveryStatus[] = ["packing", "on_the_way", "arrived", "ready_for_pickup"];
  const events = arrivedAt <= now
    ? steps.map((status) => ({ status, automatic: status !== "arrived", at: arrivedAt, by }))
    : [];
  if (finishedAt <= now) events.push({ status: "finished", automatic: false, at: finishedAt, by });
  return {
    saleNumber,
    pointId,
    status: events.at(-1)?.status ?? "waiting_goods",
    expectedPacks,
    receivedPacks: arrivedAt <= now ? expectedPacks - missing : null,
    arrivedAt: arrivedAt <= now ? arrivedAt : null,
    arrivedBy: arrivedAt <= now ? by : null,
    finishedAt: finishedAt <= now ? finishedAt : null,
    finishedBy: finishedAt <= now ? by : null,
    events,
  };
}
