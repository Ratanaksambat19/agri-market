import { expect, it, vi } from "vitest";
import { allPages } from "./allPages";

it("loads every page in order, and stops when there are no more or when the cursor does not move", async () => {
  const load = vi.fn(async (cursor: number | null) => ({ from: cursor, nextCursor: { start: 30, 30: 10, 10: null }[cursor ?? "start"] ?? null }));
  expect((await allPages(load)).map(({ from }) => from)).toEqual([null, 30, 10]);
  const stuck = vi.fn(async () => ({ nextCursor: 5 }));
  expect(await allPages(stuck)).toHaveLength(2);
});
