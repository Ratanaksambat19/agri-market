import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * New rows come in at the top. For someone who has scrolled down, the rows they are reading stay where they are.
 * Some browsers do this by themselves, but not every iPhone does. So the list turns that off, and this does it everywhere.
 */
export function useKeepPlace(list: RefObject<HTMLElement | null>, ids: string[]) {
  const first = useRef(ids[0]);
  useLayoutEffect(() => {
    const rows = list.current?.children;
    const area = list.current?.closest("main");
    const index = ids.indexOf(first.current);
    first.current = ids[0];
    // At the very top the new rows should show. -1: the old first row is gone, so nobody can tell what moved.
    if (!rows || !area || index < 1 || area.scrollTop <= 0) return;
    area.scrollTop += (rows[index] as HTMLElement).offsetTop - (rows[0] as HTMLElement).offsetTop;
  });
}
