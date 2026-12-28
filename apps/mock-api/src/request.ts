import type { Page } from "@agri/api";
import type { Context } from "hono";
import { Failure } from "./errors";
import type { State, StoredBuyer, StoredStaff, Text } from "./state";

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

/** One page of a list. The cursor is the id of the last row, so new rows at the top do not repeat old ones. */
export function page<T>(c: Context, rows: T[], id: (row: T) => string): Page<T> {
  const cursor = c.req.query("cursor");
  const limit = Math.min(Number(c.req.query("limit") ?? 20), 50);
  const start = cursor === undefined ? 0 : rows.findIndex((row) => id(row) === cursor) + 1;
  if (!Number.isInteger(limit) || limit < 1) throw new Failure("INVALID_INPUT", { fields: ["limit"] });
  if (cursor !== undefined && start === 0) throw new Failure("INVALID_INPUT", { fields: ["cursor"] });
  const items = rows.slice(start, start + limit);
  return { items, nextCursor: start + limit < rows.length ? id(items[items.length - 1]) : null };
}
