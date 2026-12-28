import { t } from "@agri/shared";

/** Grey blocks in the shape of the cards that will replace them. */
export function Skeleton({ blocks = ["h-52", "h-52"] }: { blocks?: string[] }) {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{t("common.loading")}</span>
      {blocks.map((height, index) => (
        <div key={index} className={`animate-pulse rounded-card bg-line ${height}`} />
      ))}
    </div>
  );
}
