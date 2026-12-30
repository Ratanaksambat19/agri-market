"use client";

import type { ReactNode } from "react";
import { formatDate } from "@agri/shared";
import { AlertIcon, ButtonLink, GO_BACK, Message, PullToRefresh, QueryState, ScreenLayout } from "@agri/ui";
import { ActionLink, useAccess } from "@/access";
import { t } from "@/lib/i18n";
import { useDeliveries, useDelivery, type DeliveryRow } from "@/queries/deliveries";
import { useSale } from "@/queries/sales";
import { notFound } from "@/shell/notFound";
import { PointCard } from "./PointCard";

/**
 * With a point it shows only that one. Otherwise every point of the sale that the person may see.
 * "Sort by buyer" needs the status of the sale, but drop-off staff may not load the sale: never wait for useSale here.
 */
export function ProgressScreen({ saleNumber, pointId }: { saleNumber: string; pointId?: string }) {
  return pointId === undefined ? <AllPoints saleNumber={saleNumber} /> : <OnePoint saleNumber={saleNumber} pointId={pointId} />;
}

function OnePoint({ saleNumber, pointId }: { saleNumber: string; pointId: string }) {
  const delivery = useDelivery(saleNumber, pointId);
  return (
    <Layout saleNumber={saleNumber} sale={delivery.data} onRefresh={() => delivery.refetch()}>
      <QueryState query={delivery} skeleton={skeleton} notFound={missing()}>
        {(row) => <Points rows={[row]} />}
      </QueryState>
    </Layout>
  );
}

function AllPoints({ saleNumber }: { saleNumber: string }) {
  const deliveries = useDeliveries();
  const { can } = useAccess();
  const rows = deliveries.data?.filter((row) => row.saleNumber === saleNumber) ?? [];
  // The list only has the newest finished sales. An older one opens from its own page, which needs this permission too.
  if (deliveries.data && rows.length === 0 && can("sales.view")) return <OlderSale saleNumber={saleNumber} />;
  return (
    <Layout saleNumber={saleNumber} sale={rows[0]} onRefresh={() => deliveries.refetch()}>
      <QueryState query={deliveries} skeleton={skeleton}>
        {() => (rows.length > 0 ? <Points rows={rows} /> : <Missing />)}
      </QueryState>
    </Layout>
  );
}

/** The sale says which points it had. Each one then loads its own delivery. */
function OlderSale({ saleNumber }: { saleNumber: string }) {
  const sale = useSale(saleNumber);
  return (
    <Layout
      saleNumber={saleNumber}
      sale={sale.data && { saleName: sale.data.name, pickupDate: sale.data.pickupDate }}
      onRefresh={() => sale.refetch()}
    >
      <QueryState query={sale} skeleton={skeleton} notFound={missing()}>
        {/* Every other sale would be in the list, if it had deliveries. */}
        {({ status, points }) =>
          status === "completed" && points.length > 0 ? (
            <div className="flex flex-col gap-3">
              {points.map(({ id }) => <OlderPoint key={id} saleNumber={saleNumber} pointId={id} />)}
              <SortLink saleNumber={saleNumber} />
            </div>
          ) : (
            <Missing />
          )
        }
      </QueryState>
    </Layout>
  );
}

function OlderPoint({ saleNumber, pointId }: { saleNumber: string; pointId: string }) {
  const delivery = useDelivery(saleNumber, pointId);
  return (
    <QueryState query={delivery} skeleton={skeleton.slice(0, 1)}>
      {(row) => <PointCard delivery={row} />}
    </QueryState>
  );
}

const skeleton = ["h-58", "h-32"];
const missing = () => notFound(t("shell.deliveryNotFound"), "/deliveries");

function Missing() {
  const { title, text, link } = missing();
  return (
    <Message icon={<AlertIcon className="size-12" />} title={title} text={text}>
      <ButtonLink href={link.href} {...GO_BACK}>{link.label}</ButtonLink>
    </Message>
  );
}

interface LayoutProps {
  saleNumber: string;
  /** Not there while it loads. */
  sale?: Pick<DeliveryRow, "saleName" | "pickupDate">;
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
}

function Layout({ saleNumber, sale, onRefresh, children }: LayoutProps) {
  return (
    <ScreenLayout
      title={sale?.saleName ?? t("progress.title")}
      subtitle={sale ? t("progress.subtitle", { number: saleNumber, day: formatDate(sale.pickupDate) }) : saleNumber}
      back="/deliveries"
    >
      <PullToRefresh onRefresh={onRefresh}>{children}</PullToRefresh>
    </ScreenLayout>
  );
}

function Points({ rows }: { rows: DeliveryRow[] }) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((row) => <PointCard key={row.point.id} delivery={row} />)}
      <SortLink saleNumber={rows[0].saleNumber} />
      {rows.length === 2 && rows.some(({ status }) => status !== "finished") && (
        <p className="text-sm/normal text-muted">{t("progress.whenBoth")}</p>
      )}
    </div>
  );
}

/** Comes when the sale is there. Drop-off staff may not load it, and then nothing is asked. */
function SortLink({ saleNumber }: { saleNumber: string }) {
  const { data: sale } = useSale(saleNumber);
  if (!sale) return null;
  return (
    <ActionLink action="orders.sort" status={sale.status} href={`/sales/${saleNumber}/sorting`} variant="secondary">
      {t("sorting.title")}
    </ActionLink>
  );
}
