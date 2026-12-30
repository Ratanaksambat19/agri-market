"use client";

import type { ExportInput, SaleSummary } from "@agri/api";
import { DownloadIcon, Notice } from "@agri/ui";
import { ActionButton, Can } from "@/access";
import { t } from "@/lib/i18n";
import { useExport } from "@/queries/orders";

type List = { type: "PROVINCE_TOTAL" | "ORDERS" } | { type: "SORTING_LIST"; pointId: string };

/** One list of a sale, as an Excel file or a PDF. Nothing for someone who may not download. */
export function ExportButtons({ sale, list }: { sale: SaleSummary; list: List }) {
  // One for each button, so only the one that was pressed looks busy.
  const excel = useExport(sale);
  const pdf = useExport(sale);

  const button = (label: string, format: ExportInput["format"], file: typeof excel, other: typeof excel) => (
    <ActionButton
      action="orders.export"
      status={sale.status}
      variant="secondary"
      icon={<DownloadIcon />}
      loading={file.isPending}
      onClick={() => {
        // The message is about the last try only.
        if (other.isError) other.reset();
        file.mutate({ ...list, format });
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
      {(excel.isError || pdf.isError) && <Notice tone="warning">{t("parts.exportFailed")}</Notice>}
    </Can>
  );
}
