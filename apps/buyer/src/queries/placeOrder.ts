import { onlineManager } from "@tanstack/react-query";
import { ApiError, newKey, type BuyerOrder, type PlaceOrderInput } from "@agri/api";
import { now, safeStorage, toMs } from "@agri/shared";
import { api } from "./session";

// Sends an order. Buyers cannot cancel one, so there must never be a second one by mistake.
//
// The Idempotency-Key alone decides (SRS 8.2): the server makes one order for a key, and gives that order again
// whatever else is sent with it. So the buyer has ONE key, and it only changes after an order that the buyer has seen.
// A changed or emptied basket, a refusal, leaving and a reload keep it. When an answer was lost, the next press then
// gets the order that the first one made, if it made one. The order itself tells how it differs from the last press.

type Difference = "goods" | "point" | "phone";

export type PlacedOrder = BuyerOrder & {
  /** True when an earlier press made this order, and not the last one. Its time is `placedAt`. */
  placedEarlier: boolean;
  /** What the buyer changed since, and what is NOT in this order. Empty when the order is what was just sent. */
  notAsSent: Difference[];
};

/** One press. */
export interface Press {
  input: PlaceOrderInput;
  /** The server's time when the buyer pressed, also when it had to wait for the request before it. */
  at: number;
}
interface Current {
  key: string;
  /** When the buyer pressed with this key. Not the presses that the server refused, because those made no order. */
  sent: number[];
}

const KEYS = "agri-order-keys";
const SECOND = 1000;
const MINUTE = 60 * SECOND;
/** By then the sales in the basket have closed, so nothing can be ordered twice any more. */
const TOO_OLD = 24 * 60 * MINUTE;
/** The order's time can have no parts of a second, and the clocks are never quite the same. */
const CLOCK_ERROR = 2 * SECOND;
/** Before sending again after a lost answer. */
const PAUSES = [1 * SECOND, 2 * SECOND];

// ---------- On the phone, because the app can close before the answer ----------

/** By buyer, because more than one can use this phone. */
function savedKeys(): Record<string, Current> {
  try {
    const all = Object.entries(Object(JSON.parse(safeStorage.getItem(KEYS) ?? "{}")) as Record<string, Partial<Current> | null>);
    const good = all.filter(([, one]) => typeof one?.key === "string" && Array.isArray(one.sent) && one.sent.every(Number.isFinite));
    return Object.fromEntries(good as [string, Current][]);
  } catch {
    return {}; // Broken data.
  }
}

function save(buyer: string, current: Current | null): void {
  const all = savedKeys();
  if (current) all[buyer] = current;
  else delete all[buyer];
  safeStorage.setItem(KEYS, JSON.stringify(all));
}

function currentKey(buyer: string): Current {
  const current = savedKeys()[buyer];
  const last = current?.sent.at(-1);
  return current && !(last && now() - last > TOO_OLD) ? current : { key: newKey(), sent: [] };
}

/** The next order gets a new key. Not if another tab has done that already, and uses it. */
export function finishKey(buyer: string, key: string): void {
  if (savedKeys()[buyer]?.key === key) save(buyer, null);
}

// ---------- How the order differs from what the buyer wants now ----------

const text = (lines: (string | number)[][]) => lines.map((line) => line.join("/")).sort().join();
const wantedGoods = ({ sales }: PlaceOrderInput) =>
  text(sales.flatMap(({ saleNumber, items }) => items.map(({ saleItemId, kg }) => [saleNumber, saleItemId, kg])));
const orderedGoods = ({ parts }: BuyerOrder) =>
  text(parts.flatMap(({ saleNumber, lines }) => lines.map(({ saleItemId, kg }) => [saleNumber, saleItemId, kg])));
/** The server may write a number in another way: 012 345 678 and +855 12 345 678 are the same phone. */
const phoneOf = (phone: string) => phone.replace(/\D/g, "").replace(/^(855|0)/, "");

/** `press` is null when this was not sent at all. */
function describe(order: BuyerOrder, wanted: PlaceOrderInput, press: Press | null): PlacedOrder {
  const all: [Difference, boolean][] = [
    ["goods", orderedGoods(order) !== wantedGoods(wanted)],
    ["point", order.dropoffPoint.id !== wanted.dropoffPointId],
    ["phone", phoneOf(order.phone) !== phoneOf(wanted.phone)],
  ];
  const notAsSent = all.filter(([, isDifferent]) => isDifferent).map(([what]) => what);
  const isOlder = press !== null && toMs(order.placedAt) < press.at - CLOCK_ERROR;
  return { ...order, placedEarlier: !press || isOlder || notAsSent.length > 0, notAsSent };
}

// ---------- Sending ----------

/** No answer, or a broken server in between. The order may have been made. */
const mayHaveWorked = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500);
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface Result {
  key: string;
  input: PlaceOrderInput;
  order: PlacedOrder;
}

/** Sends what the buyer wants now. After a lost answer it sends the same again, which the key makes safe. */
export async function placeOrder(buyer: string, press: Press): Promise<Result> {
  const { input, at } = press;
  const { key, sent } = currentKey(buyer);
  // Before sending, because the app can close while it waits.
  save(buyer, { key, sent: [...sent, at] });

  for (let lost = 0; ; ) {
    try {
      const order = await api.placeOrder(input, key);
      // Nothing was sent before this press, so it cannot be an earlier order.
      return { key, input, order: sent.length === 0 ? { ...order, placedEarlier: false, notAsSent: [] } : describe(order, input, press) };
    } catch (error) {
      if (!mayHaveWorked(error)) {
        // Refused, so this press made no order. Not certain when one of its answers was lost.
        if (lost === 0) forgetPress(buyer, key, at);
        throw error;
      }
      if (lost === PAUSES.length || !onlineManager.isOnline()) {
        throw new ApiError(0, "NETWORK", { message: "Not known whether there is an order", cause: error });
      }
      await pause(PAUSES[lost++]);
    }
  }
}

/** Read again, because another tab may have changed it. */
function forgetPress(buyer: string, key: string, at: number): void {
  const current = savedKeys()[buyer];
  if (current?.key !== key) return;
  const index = current.sent.lastIndexOf(at);
  save(buyer, { key, sent: current.sent.filter((_, one) => one !== index) });
}

/** For another press on a form that has its order already. Sends nothing. */
export function alreadyPlaced({ input, order }: Result, wanted: PlaceOrderInput): PlacedOrder {
  // The same press twice, such as a double tap.
  return JSON.stringify(wanted) === JSON.stringify(input) ? order : describe(order, wanted, null);
}

/** The last order on its way. */
let last: Promise<unknown> = Promise.resolve();

/** One request at a time, also after leaving the screen and coming back. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = last.then(work);
  last = result.catch(() => {});
  return result;
}
