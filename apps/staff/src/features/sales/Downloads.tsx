import type { SaleSummary } from "@agri/api";
import { Notice } from "@agri/ui";
import { ActionButton } from "@/access";
import { t } from "@/lib/i18n";
import { useExport } from "@/queries/orders";

/** The orders of a completed sale as a file. */
export function Downloads({ sale }: { sale: SaleSummary }) {
  // One for each button, so only the one that was tapped looks busy.
  const files = [
    { name: "Excel", format: "XLSX", send: useExport(sale) },
    { name: "PDF", format: "PDF", send: useExport(sale) },
  ] as const;
  return (
    <div className="flex flex-col gap-2.5 px-3.5 pb-3.5">
      <div className="grid grid-cols-2 gap-2.5">
        {files.map(({ name, format, send }) => (
          <ActionButton
            key={name}
            action="orders.export"
            status={sale.status}
            variant="secondary"
            icon={<DownloadIcon />}
            loading={send.isPending}
            onClick={() => send.mutate({ type: "ORDERS", format })}
          >
            {name}
          </ActionButton>
        ))}
      </div>
      {files.map(({ name, send }) => send.isError && <Notice key={name} tone="warning">{t("sales.downloadFailed", { file: name })}</Notice>)}
    </div>
  );
}

/** @agri/ui has no icon for this yet. */
function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
    </svg>
  );
}
