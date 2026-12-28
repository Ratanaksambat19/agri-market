import type { Client, RequestOptions } from "./client";
import type {
  ArriveInput,
  ArriveResult,
  DeliveryDetail,
  DeliverySummary,
  DraftInput,
  ExportInput,
  ExportLink,
  Handover,
  HandoverInput,
  HandoverResult,
  Item,
  ItemInput,
  OrderTotal,
  Page,
  PickupRow,
  PickupSummary,
  Ref,
  SaleDetail,
  SaleOrderRow,
  SaleSummary,
  SortingRow,
  StaffMe,
  UploadInput,
  UploadLink,
} from "./contract";

/** Give the last page's nextCursor to get the next page. */
export interface PageQuery {
  cursor?: string | null;
  /** Up to 50. */
  limit?: number;
}

export type StaffApi = ReturnType<typeof staffApi>;

/** Every staff endpoint. The ids, such as A01, are the ones in the SRS. */
export function staffApi({ json, nothing }: Client) {
  return {
    getMe: (options?: RequestOptions) => json<StaffMe>("GET", "/staff/me", options),

    // ---------- Items ----------
    /** A01 */
    getItems: ({ includeHidden }: { includeHidden?: boolean } = {}, options?: RequestOptions) =>
      json<Item[]>("GET", "/staff/items", { query: { includeHidden }, ...options }),
    /** A02 */
    createItem: (body: ItemInput, options?: RequestOptions) =>
      json<Item>("POST", "/staff/items", { body, ...options }),
    /** A03 */
    updateItem: (id: string, body: Partial<ItemInput>, options?: RequestOptions) =>
      json<Item>("PATCH", "/staff/items/:id", { params: { id }, body, ...options }),
    /** A04. Then send the photo with uploadFile. */
    createUpload: (body: UploadInput, options?: RequestOptions) =>
      json<UploadLink>("POST", "/staff/uploads", { body, ...options }),

    // ---------- Sales ----------
    /** A05 */
    getSales: ({ group, cursor, limit }: PageQuery & { group: "active" | "completed" }, options?: RequestOptions) =>
      json<Page<SaleSummary>>("GET", "/staff/sales", { query: { group, cursor, limit }, ...options }),
    /** A06 */
    getSale: (number: string, options?: RequestOptions) =>
      json<SaleDetail>("GET", "/staff/sales/:number", { params: { number }, ...options }),
    /** A07 */
    createDraft: (body: DraftInput, options?: RequestOptions) =>
      json<SaleDetail>("POST", "/staff/sales", { body, ...options }),
    /** A08 */
    updateDraft: (number: string, body: DraftInput, options?: RequestOptions) =>
      json<SaleDetail>("PATCH", "/staff/sales/:number", { params: { number }, body, ...options }),
    /** A09 */
    deleteDraft: (number: string, options?: RequestOptions) =>
      nothing("DELETE", "/staff/sales/:number", { params: { number }, ...options }),
    /** A10 */
    publishSale: (number: string, body: { version: number }, options?: RequestOptions) =>
      json<SaleDetail>("POST", "/staff/sales/:number/publish", { params: { number }, body, ...options }),
    /** A11. The time is in Cambodia, such as "16:00". */
    setClosingTime: (number: string, body: { closingTime: string }, options?: RequestOptions) =>
      json<SaleDetail>("PATCH", "/staff/sales/:number/closing-time", { params: { number }, body, ...options }),
    /** A25 */
    getProvinces: (options?: RequestOptions) => json<Ref[]>("GET", "/staff/provinces", options),

    // ---------- Orders of a sale ----------
    /** A12 */
    getOrderTotals: (number: string, options?: RequestOptions) =>
      json<OrderTotal[]>("GET", "/staff/sales/:number/order-totals", { params: { number }, ...options }),
    /** A13 */
    getSaleOrders: (number: string, { cursor, limit }: PageQuery = {}, options?: RequestOptions) =>
      json<Page<SaleOrderRow>>("GET", "/staff/sales/:number/orders", {
        params: { number },
        query: { cursor, limit },
        ...options,
      }),
    /** A14 */
    getSortingList: (number: string, { pointId }: { pointId: string }, options?: RequestOptions) =>
      json<SortingRow[]>("GET", "/staff/sales/:number/sorting-list", {
        params: { number },
        query: { pointId },
        ...options,
      }),
    /** A15. The link works for 10 minutes. */
    createExport: (number: string, body: ExportInput, options?: RequestOptions) =>
      json<ExportLink>("POST", "/staff/sales/:number/exports", { params: { number }, body, ...options }),

    // ---------- Deliveries ----------
    /** A16 */
    getDeliveries: (options?: RequestOptions) => json<DeliverySummary[]>("GET", "/staff/deliveries", options),
    /** A17 */
    getDelivery: (saleNumber: string, pointId: string, options?: RequestOptions) =>
      json<DeliveryDetail>("GET", "/staff/deliveries/:saleNumber/:pointId", {
        params: { saleNumber, pointId },
        ...options,
      }),
    /** A18 */
    arrive: (saleNumber: string, pointId: string, body: ArriveInput, options?: RequestOptions) =>
      json<ArriveResult>("POST", "/staff/deliveries/:saleNumber/:pointId/arrive", {
        params: { saleNumber, pointId },
        body,
        ...options,
      }),

    // ---------- Pickup and payment ----------
    /** A19 */
    getPickupList: (saleNumber: string, pointId: string, options?: RequestOptions) =>
      json<PickupRow[]>("GET", "/staff/deliveries/:saleNumber/:pointId/orders", {
        params: { saleNumber, pointId },
        ...options,
      }),
    /** A20. The token is the text in the buyer's QR code. */
    scan: (pointId: string, body: { token: string }, options?: RequestOptions) =>
      json<Handover>("POST", "/staff/points/:pointId/scan", { params: { pointId }, body, ...options }),
    /** A21 */
    getHandover: (pointId: string, orderNumber: string, options?: RequestOptions) =>
      json<Handover>("GET", "/staff/points/:pointId/orders/:orderNumber/handover", {
        params: { pointId, orderNumber },
        ...options,
      }),
    /** A22. Make the key with newKey, and keep it until the server confirms. */
    handover: (pointId: string, orderNumber: string, body: HandoverInput, key: string, options?: RequestOptions) =>
      json<HandoverResult>("POST", "/staff/points/:pointId/orders/:orderNumber/handover", {
        params: { pointId, orderNumber },
        body,
        key,
        ...options,
      }),
    /** A23 */
    getPickupSummary: (saleNumber: string, pointId: string, options?: RequestOptions) =>
      json<PickupSummary>("GET", "/staff/deliveries/:saleNumber/:pointId/summary", {
        params: { saleNumber, pointId },
        ...options,
      }),
    /** A24 */
    finishPickup: (saleNumber: string, pointId: string, options?: RequestOptions) =>
      json<DeliveryDetail>("POST", "/staff/deliveries/:saleNumber/:pointId/finish", {
        params: { saleNumber, pointId },
        ...options,
      }),
  };
}
