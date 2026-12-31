import { useLayoutEffect, useRef, type RefObject } from "react";

const placesOf = (list: HTMLElement) => new Map([...list.children].map((row) => [row, (row as HTMLElement).offsetTop]));

/**
 * Someone else at the point can hand over an order, which then moves down the list. The rows on the screen stay where
 * they are, so nobody taps "Hand over" of the wrong buyer. Some browsers do this by themselves, but not every iPhone does.
 * So the list turns that off, and this does it everywhere. A row that is paid must be a new element.
 */
export function useKeepPlace(list: RefObject<HTMLElement | null>, search: string) {
  const before = useRef({ search, places: new Map<Element, number>() });
  useLayoutEffect(() => {
    const area = list.current?.closest("main");
    if (!list.current || !area) return;
    const earlier = before.current;
    const places = placesOf(list.current);
    before.current = { search, places };
    // At the very top the list may move, and another search is another list.
    if (area.scrollTop <= 0 || earlier.search !== search) return;
    // How far the list itself has gone up behind the header.
    const hidden = area.getBoundingClientRect().top - list.current.getBoundingClientRect().top;
    const first = [...earlier.places].find(([row, place]) => place >= hidden && places.has(row));
    if (first) area.scrollTop += places.get(first[0])! - first[1];
  });
  // Opening a row moves the ones below it, without a new list. Otherwise the next list would scroll by that much.
  useLayoutEffect(() => {
    const rows = list.current;
    if (!rows) return;
    const observer = new ResizeObserver(() => {
      before.current.places = placesOf(rows);
    });
    observer.observe(rows);
    return () => observer.disconnect();
  });
}
