import type { Context } from "hono";
import { Failure } from "./errors";
import type { ItemName, State, StoredBuyer, StoredStaff, Text } from "./state";

/** What a handler finds in c.var. */
export interface Env {
  Variables: {
    state: State;
    /** Picks the language the caller asked for. */
    text: (value: Text) => string;
    /** Only on staff endpoints. */
    staff: StoredStaff;
    /** Only on buyer endpoints. */
    buyer: StoredBuyer;
  };
}

/** What the views need. Pass c.var. */
export type View = Pick<Env["Variables"], "state" | "text">;

/** An item may have no English name. Then buyers and staff see the Khmer one. */
export const itemName = ({ text }: Pick<View, "text">, { km, en }: ItemName): string => text({ km, en: en ?? km });

/** Reads the JSON body. Missing or empty fields give 400 with their names in details.fields. */
export async function readBody<T extends object>(c: Context, required: (keyof T & string)[] = []): Promise<T> {
  const body: unknown = await c.req.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Failure("INVALID_INPUT");
  const value = body as Record<string, unknown>;
  const fields = required.filter((field) => value[field] === undefined || value[field] === null || value[field] === "");
  if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
  return body as T;
}

/** Placing an order and taking a payment do not work without one. */
export function requireKey(c: Context): string {
  const key = c.req.header("Idempotency-Key");
  if (!key) throw new Failure("INVALID_INPUT", { fields: ["Idempotency-Key"] });
  return key;
}

/** 'true' and 'false' in the address. Undefined when it is not there. */
export function readFlag(c: Context, name: string): boolean | undefined {
  const value = c.req.query(name);
  if (value !== undefined && value !== "true" && value !== "false") throw new Failure("INVALID_INPUT", { fields: [name] });
  return value === undefined ? undefined : value === "true";
}

const MAX_LIMIT = 100;

/** The size of a page, and the number of the last row that the app has. */
export function readPage(c: Context, defaultLimit = 50): { limit: number; cursor: number | null } {
  const { limit = defaultLimit, cursor } = c.req.query();
  if (!/^\d+$/.test(String(limit)) || Number(limit) < 1 || Number(limit) > MAX_LIMIT) throw new Failure("INVALID_INPUT", { fields: ["limit"] });
  if (cursor !== undefined && !/^\d+$/.test(cursor)) throw new Failure("INVALID_INPUT", { fields: ["cursor"] });
  return { limit: Number(limit), cursor: cursor === undefined ? null : Number(cursor) };
}

/** One page of a list. The cursor is the number of the last row, so new rows at the top do not repeat old ones. */
export function page<T>(c: Context, rows: T[], numberOf: (row: T) => number, defaultLimit?: number): { rows: T[]; nextCursor: number | null } {
  const { limit, cursor } = readPage(c, defaultLimit);
  const start = cursor === null ? 0 : rows.findIndex((row) => numberOf(row) === cursor) + 1;
  if (cursor !== null && start === 0) throw new Failure("INVALID_INPUT", { fields: ["cursor"] });
  const some = rows.slice(start, start + limit);
  return { rows: some, nextCursor: start + limit < rows.length ? numberOf(some[some.length - 1]) : null };
}

/** The same for a list with the highest number first. There the last row of a page may be gone when the next page is asked for. */
export function pageByNumber<T>(c: Context, rows: T[], numberOf: (row: T) => number, defaultLimit?: number) {
  const { limit, cursor } = readPage(c, defaultLimit);
  const left = rows.filter((row) => cursor === null || numberOf(row) < cursor);
  const some = left.slice(0, limit);
  return { rows: some, nextCursor: left.length > limit ? numberOf(some[some.length - 1]) : null };
}
