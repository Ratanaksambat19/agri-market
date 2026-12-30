import type { Client, RequestOptions } from "./client";
import type {
  BuyerMe,
  BuyerMeInput,
  BuyerOrder,
  BuyerOrderPage,
  BuyerSale,
  BuyerSales,
  BuyerSignInInput,
  DropoffPoints,
  PickupCode,
  PlaceOrderInput,
  Session,
} from "./contract";
import type { PageQuery } from "./staffApi";

export type BuyerApi = ReturnType<typeof buyerApi>;

/** Every buyer endpoint. The ids, such as B01, are the ones in the API's documentation. */
export function buyerApi({ json }: Client) {
  return {
    /** B01. Send initData exactly as Telegram gives it. */
    startSession: (body: BuyerSignInInput, options?: RequestOptions) =>
      json<Session>("POST", "/buyer/session", { body, ...options }),
    /** B02 */
    getMe: (options?: RequestOptions) => json<BuyerMe>("GET", "/buyer/me", options),
    /** B02 */
    updateMe: (body: BuyerMeInput, options?: RequestOptions) =>
      json<BuyerMe>("PATCH", "/buyer/me", { body, ...options }),
    /** B03. Only open ones, and the one that closes first comes first. */
    getSales: (options?: RequestOptions) => json<BuyerSales>("GET", "/buyer/sales", options),
    /** B04 */
    getSale: (number: string, options?: RequestOptions) =>
      json<BuyerSale>("GET", "/buyer/sales/:number", { params: { number }, ...options }),
    /** B05 */
    getDropoffPoints: (options?: RequestOptions) => json<DropoffPoints>("GET", "/buyer/dropoff-points", options),
    /** B06. Make the key with newKey, and keep it until the order succeeds or the basket changes. */
    placeOrder: (body: PlaceOrderInput, key: string, options?: RequestOptions) =>
      json<BuyerOrder>("POST", "/buyer/orders", { body, key, ...options }),
    /** B07. Newest first, 20 at a time when there is no limit. */
    getOrders: ({ cursor, limit }: PageQuery = {}, options?: RequestOptions) =>
      json<BuyerOrderPage>("GET", "/buyer/orders", { query: { cursor, limit }, ...options }),
    /** B08 */
    getOrder: (number: string, options?: RequestOptions) =>
      json<BuyerOrder>("GET", "/buyer/orders/:number", { params: { number }, ...options }),
    /** B09 */
    getPickupCode: (number: string, options?: RequestOptions) =>
      json<PickupCode>("GET", "/buyer/orders/:number/pickup-code", { params: { number }, ...options }),
  };
}
