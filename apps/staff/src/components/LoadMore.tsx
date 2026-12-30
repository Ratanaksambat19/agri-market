"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { Button, Notice, Skeleton } from "@agri/ui";
import { t } from "@/lib/i18n";

interface Props {
  /** A list that comes in pages. */
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; fetchNextPage: () => Promise<unknown> };
  /** One row that is still loading, such as "h-32". */
  skeleton: string;
}

/** The end of a list. The next page loads a little before the person gets here. */
export function LoadMore({ query, skeleton }: Props) {
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;
  const end = useRef<HTMLDivElement>(null);
  const load = () => void query.fetchNextPage();
  const loadNow = useEffectEvent(load);
  const canLoad = hasNextPage && !isFetchingNextPage && !isFetchNextPageError;

  useEffect(() => {
    if (!canLoad || !end.current) return;
    // It starts again after each page, and then reports at once where the end is. So short pages fill the screen too.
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
          <Notice tone="warning">{t("parts.moreFailed")}</Notice>
          <Button variant="secondary" loading={isFetchingNextPage} onClick={load}>{t("common.tryAgain")}</Button>
        </div>
      ) : (
        <Skeleton blocks={[skeleton]} />
      )}
    </div>
  );
}
