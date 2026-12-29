import type { QueryClient } from "@tanstack/react-query";
import { ApiError, newKey, type BuyerOrder, type PlaceOrderInput } from "@agri/api";
import { now, safeStorage, toMs } from "@agri/shared";
import { useBasket } from "@/features/basket/store";
import { api } from "./session";

// Sends an order, and finds out what happened when the answer gets lost. Buyers cannot cancel an order,
// so a second one by mistake is worse than asking the buyer to try again.

/**
 * The order, with what is different from what this press sent. That is normally nothing. Otherwise an earlier try,
 * whose answer was lost, had worked after all, and then the changed basket, pickup point or phone number was NOT sent.
 */
export type PlacedOrder = BuyerOrder & { notAsSent: ("goods" | "point" | "phone")[] };

/** One basket that was sent, or was about to be, and has no answer yet that settles it. */
interface Attempt {
  key: string;
  /** Exactly what was in the basket. */
  goods: string;
  /** The part of it that an order also has. An order has no ids of its goods, only their names and kg. */
  packs: string;
  /** Every pickup point and phone number it was sent with. */
  points: string[];
  phones: string[];
  /** The orders that this phone knew before. */
  known: string[];
  /** The server's time at the first try. */
  at: number;
}

// On the phone, like the basket: the app can close before the answer.
const ATTEMPTS = "agri-order-attempts";
const MINUTE = 60_000;
/** By then the sales in the basket have closed. */
const TOO_OLD = 24 * 60 * MINUTE;

const isAttempt = (one: Partial<Attempt> | null) =>
  typeof one?.key === "string" && typeof one.goods === "string" && typeof one.packs === "string" && typeof one.at === "number" &&
  [one.points, one.phones, one.known].every(Array.isArray);

function savedAttempts(): Attempt[] {
  try {
    const saved = JSON.parse(safeStorage.getItem(ATTEMPTS) ?? "[]") as Attempt[];
    return saved.filter((one) => isAttempt(one) && now() - one.at < TOO_OLD);
  } catch {
    return []; // Broken data.
  }
}

const saveAttempts = (attempts: Attempt[]) => safeStorage.setItem(ATTEMPTS, JSON.stringify(attempts));

export const forgetAttempts = () => safeStorage.removeItem(ATTEMPTS);

// An empty basket ends it. Whatever the buyer chooses next is a new order, also when it is the same goods.
useBasket.subscribe((basket) => {
  if (Object.keys(basket).length === 0) forgetAttempts();
});

type Sales = PlaceOrderInput["sales"];
/** The order of the sales and of the goods does not matter. */
const goodsOf = (sales: Sales) =>
  sales.flatMap(({ saleNumber, items }) => items.map(({ saleItemId, kg }) => `${saleNumber}/${saleItemId}/${kg}`)).sort().join();
const packsOf = (packs: { saleNumber: string; kg: number }[]) => packs.map(({ saleNumber, kg }) => `${saleNumber}/${kg}`).sort().join();
const packsOfBasket = (sales: Sales) => packsOf(sales.flatMap(({ saleNumber, items }) => items.map(({ kg }) => ({ saleNumber, kg }))));
const packsOfOrder = ({ parts }: BuyerOrder) => packsOf(parts.flatMap(({ saleNumber, lines }) => lines.map(({ kg }) => ({ saleNumber, kg }))));
const digits = (phone: string) => phone.replace(/\D/g, "");

/** No answer, or a broken server in between. The order may have been made. */
const mayHaveWorked = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500);
const unknown = (cause: unknown) => new ApiError(0, "NETWORK", { message: "Not known whether there is an order", cause });

/** Asks the server which of these attempts made an order, if any. Fails when that cannot be found out. */
async function findPlaced(attempts: Attempt[], input: PlaceOrderInput): Promise<PlacedOrder | undefined> {
  // Not through the cache. That could give the answer to an older request, from before the order.
  const orders = await api.getOrders();
  for (const { goods, packs, phones, known, at } of attempts) {
    const order = orders.find(
      (one) => !known.includes(one.number) && toMs(one.placedAt) > at - MINUTE && packsOfOrder(one) === packs,
    );
    if (!order) continue;
    const notAsSent: PlacedOrder["notAsSent"] = differentPoint(order, input);
    if (goods !== goodsOf(input.sales)) notAsSent.unshift("goods");
    // An order does not say its phone number, so this is about all that were sent.
    if (phones.some((phone) => phone !== digits(input.phone))) notAsSent.push("phone");
    return { ...order, notAsSent };
  }
}

const differentPoint = (order: BuyerOrder, { dropoffPointId }: PlaceOrderInput): PlacedOrder["notAsSent"] =>
  order.dropoffPoint.id === dropoffPointId ? [] : ["point"];

const withOne = (all: string[], one: string) => (all.includes(one) ? all : [...all, one]);

/** Gives the order from sending this, or from an earlier try that had worked without an answer. */
export async function placeOrder(client: QueryClient, input: PlaceOrderInput): Promise<PlacedOrder> {
  const attempts = savedAttempts();
  const goods = goodsOf(input.sales);
  const phone = digits(input.phone);
  const isSame = (one: Attempt) =>
    one.goods === goods && one.points.every((id) => id === input.dropoffPointId) && one.phones.every((other) => other === phone);

  // The key makes it safe to send the same again. Something else could make a second order, so first find out.
  if (!attempts.every(isSame)) {
    const found = await findPlaced(attempts, input).catch((error) => {
      throw mayHaveWorked(error) ? unknown(error) : error;
    });
    if (found) return found;
  }

  const earlier = attempts.find((one) => one.goods === goods);
  const attempt: Attempt = {
    key: earlier?.key ?? newKey(),
    goods,
    packs: packsOfBasket(input.sales),
    points: withOne(earlier?.points ?? [], input.dropoffPointId),
    phones: withOne(earlier?.phones ?? [], phone),
    known: earlier?.known ?? (client.getQueryData<BuyerOrder[]>(["orders"]) ?? []).map(({ number }) => number),
    at: earlier?.at ?? now(),
  };
  // Before sending, because the app can close while it waits.
  saveAttempts([...attempts.filter((one) => one !== earlier), attempt]);

  try {
    const order = await api.placeOrder(input, attempt.key);
    return { ...order, notAsSent: differentPoint(order, input) };
  } catch (error) {
    if (!mayHaveWorked(error)) {
      // Refused, so this try made no order. An earlier one without an answer still may have.
      saveAttempts(savedAttempts().flatMap((one) => (one.key !== attempt.key ? one : earlier ?? [])));
      throw error;
    }
    const found = await findPlaced([attempt], input).catch(() => undefined);
    if (found) return found;
    throw unknown(error);
  }
}

/** The last order on its way. */
let last: Promise<unknown> = Promise.resolve();

/** One order at a time, also after leaving the screen and coming back. Until then it is not known what the first one did. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = last.then(work);
  last = result.catch(() => {});
  return result;
}
