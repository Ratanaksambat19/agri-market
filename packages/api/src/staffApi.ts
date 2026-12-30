import type { Client, RequestOptions } from "./client";
import type {
  ArriveInput,
  ArriveResult,
  ClosingTimeInput,
  DeliveryDetail,
  DeliveryPage,
  DraftChange,
  DraftInput,
  ExportInput,
  ExportLink,
  FinishResult,
  Handover,
  HandoverInput,
  HandoverResult,
  Item,
  ItemChange,
  ItemInput,
  ItemPage,
  OrderTotals,
  Photo,
  PickupPage,
  PickupSummary,
  PostPreview,
  PublishInput,
  Ref,
  SaleDetail,
  SaleOrderPage,
  SalePage,
  ScanInput,
  SignInInput,
  SortingList,
  StaffMe,
  StaffSession,
} from "./contract";

/** Give the last page's nextCursor to get the next page. */
export interface PageQuery {
  cursor?: number | null;
  /** 50 when it is left out. */
  limit?: number;
}

/** A photo of 5 MB over a weak signal takes longer than an ordinary request may. */
const PHOTO_LIMIT = 2 * 60_000;

export type StaffApi = ReturnType<typeof staffApi>;

/** Every staff endpoint. The ids, such as A01, are the ones in the API's documentation. */
export function staffApi({ json, nothing }: Client) {
  return {
    /** Works without a token. A 401 means a wrong name or password, and a 429 means more than 5 tries in a minute. */
    signIn: (body: SignInInput, options?: RequestOptions) =>
      json<StaffSession>("POST", "/staff/session", { body, ...options }),
    getMe: (options?: RequestOptions) => json<StaffMe>("GET", "/staff/me", options),

    // ---------- Items ----------
    /** A01. Newest first. Without `hidden` it gives all of them, with false only the ones that new sales can use. */
    getItems: ({ search, hidden, cursor, limit }: PageQuery & { search?: string; hidden?: boolean } = {}, options?: RequestOptions) =>
      json<ItemPage>("GET", "/staff/items", { query: { search, hidden, cursor, limit }, ...options }),
    /** A02 */
    createItem: (body: ItemInput, options?: RequestOptions) =>
      json<Item>("POST", "/staff/items", { body, ...options }),
    /** A03 */
    updateItem: (id: string, body: ItemChange, options?: RequestOptions) =>
      json<Item>("PATCH", "/staff/items/:id", { params: { id }, body, ...options }),
    /** A04. JPEG, PNG or WebP, up to 5 MB. Then save its photoKey with the item. */
    uploadPhoto: (photo: Blob, options?: RequestOptions) => {
      const body = new FormData();
      body.append("file", photo);
      return json<Photo>("POST", "/staff/uploads", { body, timeout: PHOTO_LIMIT, ...options });
    },

    // ---------- Sales ----------
    /** A05. Newest first. */
    getSales: ({ tab, cursor, limit }: PageQuery & { tab: "in_progress" | "completed" }, options?: RequestOptions) =>
      json<SalePage>("GET", "/staff/sales", { query: { tab, cursor, limit }, ...options }),
    /** A06 */
    getSale: (number: string, options?: RequestOptions) =>
      json<SaleDetail>("GET", "/staff/sales/:number", { params: { number }, ...options }),
    /** A07. Needs every field. */
    createDraft: (body: DraftInput, options?: RequestOptions) =>
      json<SaleDetail>("POST", "/staff/sales", { body, ...options }),
    /** A08 */
    updateDraft: (number: string, body: DraftChange, options?: RequestOptions) =>
      json<SaleDetail>("PATCH", "/staff/sales/:number", { params: { number }, body, ...options }),
    /** A09 */
    deleteDraft: (number: string, options?: RequestOptions) =>
      nothing("DELETE", "/staff/sales/:number", { params: { number }, ...options }),
    /** A10. Also posts the sale to the Telegram channel. */
    publishSale: (number: string, body: PublishInput, options?: RequestOptions) =>
      json<SaleDetail>("POST", "/staff/sales/:number/publish", { params: { number }, body, ...options }),
    /** A11. The time is in Cambodia, such as "16:00". */
    setClosingTime: (number: string, body: ClosingTimeInput, options?: RequestOptions) =>
      json<SaleDetail>("PATCH", "/staff/sales/:number/closing-time", { params: { number }, body, ...options }),
    getProvinces: (options?: RequestOptions) => json<Ref[]>("GET", "/staff/provinces", options),
    /** What the post in the channel looks like. */
    getPostPreview: (number: string, options?: RequestOptions) =>
      json<PostPreview>("GET", "/staff/sales/:number/post-preview", { params: { number }, ...options }),

    // ---------- Orders of a sale ----------
    /** A12 */
    getOrderTotals: (number: string, options?: RequestOptions) =>
      json<OrderTotals>("GET", "/staff/sales/:number/order-totals", { params: { number }, ...options }),
    /** A13. Newest first. */
    getSaleOrders: (number: string, { cursor, limit }: PageQuery = {}, options?: RequestOptions) =>
      json<SaleOrderPage>("GET", "/staff/sales/:number/orders", {
        params: { number },
        query: { cursor, limit },
        ...options,
      }),
    /** A14. Without a point it gives all of them. */
    getSortingList: (number: string, { pointId }: { pointId?: string } = {}, options?: RequestOptions) =>
      json<SortingList>("GET", "/staff/sales/:number/sorting-list", {
        params: { number },
        query: { pointId },
        ...options,
      }),
    /** A15. The link works for 10 minutes. */
    createExport: (number: string, body: ExportInput, options?: RequestOptions) =>
      json<ExportLink>("POST", "/staff/sales/:number/exports", { params: { number }, body, locale: "km", ...options }),

    // ---------- Deliveries ----------
    /** A16. Newest sale first. Only the points this person may see. */
    getDeliveries: ({ finished, cursor, limit }: PageQuery & { finished?: boolean } = {}, options?: RequestOptions) =>
      json<DeliveryPage>("GET", "/staff/deliveries", { query: { finished, cursor, limit }, ...options }),
    /** A17 */
    getDelivery: (saleNumber: string, pointId: string, options?: RequestOptions) =>
      json<DeliveryDetail>("GET", "/staff/deliveries/:saleNumber/:pointId", {
        params: { saleNumber, pointId },
        ...options,
      }),
    /** A18. Safe to repeat. */
    arrive: (saleNumber: string, pointId: string, body: ArriveInput, options?: RequestOptions) =>
      json<ArriveResult>("POST", "/staff/deliveries/:saleNumber/:pointId/arrive", {
        params: { saleNumber, pointId },
        body,
        ...options,
      }),

    // ---------- Pickup and payment ----------
    /** A19 */
    getPickupList: (saleNumber: string, pointId: string, { search, cursor, limit }: PageQuery & { search?: string } = {}, options?: RequestOptions) =>
      json<PickupPage>("GET", "/staff/deliveries/:saleNumber/:pointId/orders", {
        params: { saleNumber, pointId },
        query: { search, cursor, limit },
        ...options,
      }),
    /** A20. The token is the text in the buyer's QR code. */
    scan: (pointId: string, body: ScanInput, options?: RequestOptions) =>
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
    /** A24. Safe to repeat. */
    finishPickup: (saleNumber: string, pointId: string, options?: RequestOptions) =>
      json<FinishResult>("POST", "/staff/deliveries/:saleNumber/:pointId/finish", {
        params: { saleNumber, pointId },
        ...options,
      }),
  };
}
