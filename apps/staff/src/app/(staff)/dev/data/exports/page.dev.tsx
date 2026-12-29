"use client";

import type { ExportInput, SaleDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { ActionButton } from "@/access";
import { useExport } from "@/queries/orders";
import { useSale } from "@/queries/sales";

/** To try useExport on a real phone. A slow answer is the hard case: curl -X POST .../__mock/delay -d '{ "ms": 5000 }'. */
export default function Page() {
  const sale = useSale("SO-0031");
  return (
    <ScreenLayout title="useExport" back="/sales">
      <QueryState query={sale}>
        {(data) => (
          <div className="flex flex-col gap-2">
            <Export sale={data} format="XLSX" />
            <Export sale={data} format="PDF" />
          </div>
        )}
      </QueryState>
    </ScreenLayout>
  );
}

function Export({ sale, format }: { sale: SaleDetail; format: ExportInput["format"] }) {
  const file = useExport(sale);
  return (
    <>
      <ActionButton action="orders.export" status={sale.status} loading={file.isPending} onClick={() => file.mutate({ type: "ORDERS", format })}>
        {format}
      </ActionButton>
      {file.error && <p role="alert">{file.error.message}</p>}
    </>
  );
}
