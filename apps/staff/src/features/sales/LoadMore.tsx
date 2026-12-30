import { useEffect, useEffectEvent, useRef } from "react";
import { Button, Notice, Skeleton } from "@agri/ui";
import { t } from "@/lib/i18n";
import type { useSales } from "@/queries/sales";

/** The end of the list. The next page loads a little before the person gets here. */
export function LoadMore({ sales }: { sales: ReturnType<typeof useSales> }) {
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = sales;
  const end = useRef<HTMLDivElement>(null);
  const loadNext = useEffectEvent(() => void sales.fetchNextPage());
  const canLoad = hasNextPage && !isFetchingNextPage && !isFetchNextPageError;

  useEffect(() => {
    if (!canLoad || !end.current) return;
    // It starts again after each page, and then reports at once where the end is. So short pages fill the screen too.
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && loadNext(), {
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
          <Notice tone="warning">{t("sales.moreFailed")}</Notice>
          <Button variant="secondary" loading={isFetchingNextPage} onClick={() => void sales.fetchNextPage()}>{t("common.tryAgain")}</Button>
        </div>
      ) : (
        <Skeleton blocks={["h-32"]} />
      )}
    </div>
  );
}
