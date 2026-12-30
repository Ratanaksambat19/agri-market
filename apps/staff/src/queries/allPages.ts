import type { Paged } from "@agri/api";

/** Loads one page after the other, for a list that a screen needs as a whole. */
export async function allPages<P extends Paged>(load: (cursor: number | null) => Promise<P>): Promise<P[]> {
  const pages: P[] = [];
  let cursor: number | null = null;
  do {
    const page: P = await load(cursor);
    pages.push(page);
    // A server that gives the same cursor again must not keep the phone busy for ever.
    cursor = page.nextCursor === cursor ? null : page.nextCursor;
  } while (cursor !== null);
  return pages;
}
