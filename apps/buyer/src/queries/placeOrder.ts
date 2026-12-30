import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { ApiError, newKey, type BuyerOrder, type BuyerSale, type PlaceOrderInput } from "@agri/api";
import { now, safeStorage, toMs } from "@agri/shared";
import { api } from "./session";

// Sends an order. Buyers cannot cancel one, so there must never be a second one by mistake.
//
// The Idempotency-Key alone decides (SRS 8.2): the server makes one order for a key, and gives that order again
// whatever else is sent with it. So the buyer has ONE key, and it only changes after an order that the buyer has seen.
// A changed or emptied basket, a refusal, leaving and a reload keep it. When an answer was lost, the next press then
// gets the order that the first one made, if it made one. What was sent is kept too, to say how that order differs.

type Difference = "goods" | "point" | "phone";

export type PlacedOrder = BuyerOrder & {
  /** True when an earlier press made this order, and not the last one. Its time is `placedAt`. */
  placedEarlier: boolean;
  /**
   * What the buyer changed since, and what is NOT in this order. Empty when the order is what was just sent.
   * When `placedEarlier` is false, it only means "perhaps not": an order does not say everything about itself.
   */
  notAsSent: Difference[];
};

/** One press. */
export interface Sent {
  input: PlaceOrderInput;
  /** The server's time when the buyer pressed, also when it had to wait for the request before it. */
  at: number;
}
interface Current {
  key: string;
  sent: Sent[];
}

const KEYS = "agri-order-keys";
const SECOND = 1000;
const MINUTE = 60 * SECOND;
/** By then the sales in the basket have closed, so nothing can be ordered twice any more. */
const TOO_OLD = 24 * 60 * MINUTE;
/** No request is on its way for longer. The app itself gives up after 30 seconds. */
const TOO_LATE = 5 * MINUTE;
/** The order's time can have no parts of a second, and the clocks are never quite the same. */
const CLOCK_ERROR = 2 * SECOND;
/** Before sending again after a lost answer. */
const PAUSES = [1 * SECOND, 2 * SECOND];

// ---------- On the phone, because the app can close before the answer ----------

const isSent = (one: Partial<Sent> | null) => typeof one?.at === "number" && Array.isArray(one.input?.sales);

/** By buyer, because more than one can use this phone. */
function savedKeys(): Record<string, Current> {
  try {
    const all = Object.entries(Object(JSON.parse(safeStorage.getItem(KEYS) ?? "{}")) as Record<string, Partial<Current> | null>);
    const good = all.filter(([, one]) => typeof one?.key === "string" && Array.isArray(one.sent) && one.sent.every(isSent));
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
  return current && !(last && now() - last.at > TOO_OLD) ? current : { key: newKey(), sent: [] };
}

/** The next order gets a new key. Not if another tab has done that already, and uses it. */
export function finishKey(buyer: string, key: string): void {
  if (savedKeys()[buyer]?.key === key) save(buyer, null);
}

// ---------- Which press made this order ----------

const goodsOf = ({ sales }: PlaceOrderInput) =>
  sales.flatMap(({ saleNumber, items }) => items.map(({ saleItemId, kg }) => ({ saleNumber, saleItemId, kg })));
const text = (lines: unknown[][]) => lines.map((line) => line.join("/")).sort().join();
const exactly = (input: PlaceOrderInput) => text(goodsOf(input).map(({ saleNumber, saleItemId, kg }) => [saleNumber, saleItemId, kg]));
const digits = (phone: string) => phone.replace(/\D/g, "");

const linesOf = ({ parts }: BuyerOrder) => parts.flatMap(({ saleNumber, lines }) => lines.map((line) => ({ saleNumber, ...line })));
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function differences(a: PlaceOrderInput, b: PlaceOrderInput): Difference[] {
  const all: [Difference, boolean][] = [
    ["goods", exactly(a) !== exactly(b)],
    ["point", a.dropoffPointId !== b.dropoffPointId],
    ["phone", digits(a.phone) !== digits(b.phone)],
  ];
  return all.filter(([, isDifferent]) => isDifferent).map(([what]) => what);
}

/**
 * Leaves the presses that sent exactly the goods of this order. An order has the names and prices of its goods, but
 * not their ids, so this needs their sales. The basket has just shown them, so they are nearly always here.
 */
async function withTheseGoods(client: QueryClient, order: BuyerOrder, sent: Sent[]): Promise<Sent[]> {
  const numbers = [...new Set(sent.flatMap(({ input }) => input.sales.map(({ saleNumber }) => saleNumber)))];
  const load = (number: string) =>
    client
      .fetchQuery<BuyerSale | null>({ queryKey: ["sales", number], queryFn: () => api.getSale(number), staleTime: Infinity, retry: false })
      .catch(() => null);
  // The order is there, so the buyer must not wait long for this.
  const sales = (await Promise.race([Promise.all(numbers.map(load)), pause(3 * SECOND)])) ?? [];
  const items = new Map(sales.flatMap((sale) => sale?.items.map((item) => [`${sale.number}/${item.id}`, item] as const) ?? []));

  const ordered = text(linesOf(order).map(({ saleNumber, name, kg, amount }) => [saleNumber, name, kg, amount]));
  const isIt = ({ input }: Sent) => {
    const lines = goodsOf(input).map(({ saleNumber, saleItemId, kg }) => {
      const item = items.get(`${saleNumber}/${saleItemId}`);
      return item && [saleNumber, item.name, kg, kg * item.pricePerKg];
    });
    // Without its sale nobody can tell, so it stays possible.
    return lines.includes(undefined) || text(lines as unknown[][]) === ordered;
  };
  const left = sent.filter(isIt);
  return left.length > 0 ? left : sent;
}

/** Compares the order with what the buyer wants now. `press` is null when that was not sent at all. */
async function describe(client: QueryClient, order: BuyerOrder, wanted: PlaceOrderInput, sent: Sent[], press: Sent | null): Promise<PlacedOrder> {
  const placedAt = toMs(order.placedAt);
  const kgs = (lines: { saleNumber: string; kg: number }[]) => text(lines.map(({ saleNumber, kg }) => [saleNumber, kg]));
  const kgsOrdered = kgs(linesOf(order));
  let possible = sent.filter(
    ({ input, at }) =>
      placedAt >= at - CLOCK_ERROR &&
      placedAt <= at + TOO_LATE &&
      input.dropoffPointId === order.dropoffPoint.id &&
      kgs(goodsOf(input)) === kgsOrdered,
  );
  if (new Set(possible.map(({ input }) => exactly(input))).size > 1) possible = await withTheseGoods(client, order, possible);

  // When it is not certain which press it was, this says all that could be different, and not nothing.
  const found = new Set(possible.flatMap(({ input }) => differences(input, wanted)));
  if (possible.length === 0) {
    // The phone's clock was changed. Then only what the order itself says is left.
    if (kgsOrdered !== kgs(goodsOf(wanted))) found.add("goods");
    if (order.dropoffPoint.id !== wanted.dropoffPointId) found.add("point");
  }
  return {
    ...order,
    placedEarlier: !press || (possible.length > 0 ? !possible.includes(press) : placedAt < press.at - CLOCK_ERROR),
    notAsSent: (["goods", "point", "phone"] as const).filter((what) => found.has(what)),
  };
}

// ---------- Sending ----------

/** No answer, or a broken server in between. The order may have been made. */
const mayHaveWorked = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500);

export interface Result {
  key: string;
  input: PlaceOrderInput;
  order: PlacedOrder;
}

/** Sends what the buyer wants now. After a lost answer it sends the same again, which the key makes safe. */
export async function placeOrder(client: QueryClient, buyer: string, press: Sent): Promise<Result> {
  const { input } = press;
  const { key, sent } = currentKey(buyer);
  // Before sending, because the app can close while it waits.
  save(buyer, { key, sent: [...sent, press] });

  for (let lost = 0; ; ) {
    try {
      const order = await api.placeOrder(input, key);
      const isFirst = sent.length === 0;
      return { key, input, order: isFirst ? { ...order, placedEarlier: false, notAsSent: [] } : await describe(client, order, input, [...sent, press], press) };
    } catch (error) {
      if (!mayHaveWorked(error)) {
        // Refused, so this press made no order. Not certain when one of its answers was lost.
        if (lost === 0) forgetPress(buyer, key, press);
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
function forgetPress(buyer: string, key: string, press: Sent): void {
  const current = savedKeys()[buyer];
  if (current?.key !== key) return;
  const at = current.sent.findIndex((one) => JSON.stringify(one) === JSON.stringify(press));
  save(buyer, { key, sent: current.sent.filter((_, index) => index !== at) });
}

/** For another press on a form that has its order already. Sends nothing. */
export async function alreadyPlaced(client: QueryClient, buyer: string, { key, input, order }: Result, wanted: PlaceOrderInput): Promise<PlacedOrder> {
  // The same press twice, such as a double tap.
  if (JSON.stringify(wanted) === JSON.stringify(input)) return order;
  const current = savedKeys()[buyer];
  return describe(client, order, wanted, current?.key === key ? current.sent : [{ input, at: toMs(order.placedAt) }], null);
}

/** The last order on its way. */
let last: Promise<unknown> = Promise.resolve();

/** One request at a time, also after leaving the screen and coming back. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = last.then(work);
  last = result.catch(() => {});
  return result;
}
