"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { Button, Notice, Skeleton } from "@agri/ui";
import { t } from "@/lib/i18n";
import type { useOrders } from "@/queries/orders";

/** The end of the list. The next page loads a little before the buyer gets here. */
export function MoreOrders({ query }: { query: ReturnType<typeof useOrders> }) {
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;
  const end = useRef<HTMLDivElement>(null);
  const load = () => void query.fetchNextPage();
  const loadNow = useEffectEvent(load);
  const canLoad = hasNextPage && !isFetchingNextPage && !isFetchNextPageError;

  useEffect(() => {
    if (!canLoad || !end.current) return;
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && loadNow(), {
      // Without the part that scrolls, the browser ignores the margin.
      root: end.current.closest("main"),
      rootMargin: "400px",
    });
    watcher.observe(end.current);
    return () => watcher.disconnect();
  }, [canLoad]);

  if (!hasNextPage) return null;
  return (
    <div ref={end}>
      {isFetchNextPageError ? (
        <div className="flex flex-col gap-2.5">
          <Notice tone="warning">{t("ordersList.moreFailed")}</Notice>
          <Button variant="secondary" loading={isFetchingNextPage} onClick={load}>{t("common.tryAgain")}</Button>
        </div>
      ) : (
        <Skeleton blocks={["h-28"]} />
      )}
    </div>
  );
}
