"use client";

import type { SaleDetail } from "@agri/api";
import { Notice } from "@agri/ui";
import { ActionButton, Can } from "@/access";
import { t } from "@/lib/i18n";
import { useExport } from "@/queries/orders";

/** The sorting list of one drop-off point, as an Excel file or a PDF. */
export function ExportButtons({ sale, pointId }: { sale: SaleDetail; pointId: string }) {
  // One for each button, so only the one that was pressed looks busy.
  const excel = useExport(sale);
  const pdf = useExport(sale);

  const button = (label: string, format: "XLSX" | "PDF", file: typeof excel, other: typeof excel) => (
    <ActionButton
      action="orders.export"
      status={sale.status}
      variant="secondary"
      icon={<DownloadIcon />}
      loading={file.isPending}
      onClick={() => {
        // The message is about the last try only.
        if (other.isError) other.reset();
        file.mutate({ type: "SORTING_LIST", format, pointId });
      }}
    >
      {label}
    </ActionButton>
  );

  return (
    <Can action="orders.export" status={sale.status}>
      <div className="grid grid-cols-2 gap-2.5">
        {button("Excel", "XLSX", excel, pdf)}
        {button("PDF", "PDF", pdf, excel)}
      </div>
      {(excel.isError || pdf.isError) && <Notice tone="warning">{t("sorting.exportFailed")}</Notice>}
    </Can>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
    </svg>
  );
}
