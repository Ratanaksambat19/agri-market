// The types of the real API, version 1: https://api.vengteu.dev/docs
// The comment above each type has its name there. `pnpm --filter @agri/api check-backend` compares them all with
// the running server, so run it after every backend release, and correct this file when it reports a difference.

export type Riel = number; // whole riel
export type Kg = number; // whole kg. 1 kg is 1 pack
export type IsoTime = string; // "2026-12-28T08:00:00Z"
export type IsoDate = string; // "2026-12-28", a Cambodia date

export type Permission =
  | 'ITEMS.VIEW' | 'ITEMS.CREATE' | 'ITEMS.EDIT'
  | 'SALES.VIEW' | 'SALES.CREATE' | 'SALES.EDIT' | 'SALES.PUBLISH' | 'SALES.SET_CLOSING'
  | 'ORDERS.VIEW' | 'ORDERS.EXPORT'
  | 'DELIVERY.VIEW' | 'DELIVERY.ARRIVE' | 'DELIVERY.HANDOVER'
  | 'DELIVERY.RECEIVE' | 'DELIVERY.PACK' | 'DELIVERY.DISPATCH' | 'DELIVERY.READY';
export type Scope = 'ALL' | 'ASSIGNED_POINTS';

/** From "packing" to "ready_for_pickup" the sale is closed, and this is its drop-off point furthest behind. */
export type SaleStatus = 'draft' | 'open' | 'closed' | 'packing' | 'on_the_way' | 'arrived' | 'ready_for_pickup' | 'completed';
export type DeliveryStatus =
  | 'waiting_goods' | 'packing' | 'on_the_way' | 'arrived' | 'ready_for_pickup' | 'finished' | 'skipped';
export type PartStatus = 'ordered' | 'ready_for_pickup' | 'paid' | 'not_collected';
export type OrderStatus = 'ordered' | 'partly_ready' | 'ready_for_pickup' | 'paid' | 'past';
export type PaymentMethod = 'CASH' | 'KHQR';

/** Every list that comes in pages has this. Null on the last page. */
export interface Paged { nextCursor: number | null }
/** PointDto, ProvinceDto, OrderPointDto */
export interface Ref { id: string; name: string }

// ---------- Staff ----------
/** SignInDto */
export interface SignInInput { username: string; password: string }
/** SessionDto */
export interface StaffSession { token: string; expiresAt: IsoTime }
/** RoleDto. For display only. */
export interface Role { key: string; name: string }
/** MeDto */
export interface StaffMe {
  permissions: Partial<Record<Permission, Scope>>;
  username: string; name: string; role: Role; points: Ref[];
}

/** ItemDto */
export interface Item {
  id: string; code: string; nameKm: string; nameEn: string | null; photoKey: string | null; photoUrl: string | null;
  pricePerKg: Riel; usualKg: Kg; hidden: boolean;
}
/** ItemPageDto */
export interface ItemPage extends Paged { items: Item[] }
/** CreateItemDto. The photoKey is from uploadPhoto. */
export interface ItemInput { nameKm: string; nameEn?: string | null; photoKey?: string | null; pricePerKg: Riel; usualKg: Kg }
/** UpdateItemDto */
export interface ItemChange {
  nameKm?: string; nameEn?: string | null; photoKey?: string | null; pricePerKg?: Riel; usualKg?: Kg; hidden?: boolean;
}
/** PhotoDto */
export interface Photo { photoKey: string; photoUrl: string }

/** SaleSummaryDto. Orders and amounts count only the goods from this sale. */
export interface SaleSummary {
  number: string; name: string; province: Ref; status: SaleStatus;
  sellingDate: IsoDate; pickupDate: IsoDate; closesAt: IsoTime;
  itemCount: number; offeredKg: Kg; orderedKg: Kg; buyerCount: number; totalAmount: Riel;
  orderCount: number; collectedCount: number;
}
/** SalePageDto */
export interface SalePage extends Paged { sales: SaleSummary[] }
/** SaleItemInputDto. Without a price the sale takes the price of the item. **The real API does not have `pricePerKg` yet.** */
export interface SaleItemInput { itemId: string; offeredKg: Kg; pricePerKg?: Riel }
/** CreateSaleDto. Pickup is always the day after the selling date. The closing time is in Cambodia, such as "15:00". */
export interface DraftInput { name: string; provinceId: string; sellingDate: IsoDate; closingTime: string; items: SaleItemInput[] }
/** UpdateSaleDto */
export interface DraftChange { name?: string; provinceId?: string; sellingDate?: IsoDate; closingTime?: string; items?: SaleItemInput[] }
/** SaleItemDto. `hidden` is only true in a draft: the item was hidden since, so it must go before the sale can open. */
export interface SaleItem {
  id: string; itemId: string; nameKm: string; nameEn: string | null; photoUrl: string | null;
  pricePerKg: Riel; offeredKg: Kg; orderedKg: Kg; hidden: boolean;
}
/** SalePointDto. Only points that have orders. */
export interface SalePoint { id: string; name: string; buyerCount: number; orderedKg: Kg }
/** SaleDto */
export interface SaleDetail extends SaleSummary {
  version: number; channelPost: 'pending' | 'sent' | 'failed' | null; items: SaleItem[]; points: SalePoint[];
}
/** PublishSaleDto */
export interface PublishInput { version: number }
/** ClosingTimeDto */
export interface ClosingTimeInput { closingTime: string }
/** PostPreviewDto. Telegram HTML, with only <b> and line breaks. The button is null when the sale has closed. */
export interface PostPreview { html: string; button: string | null }

/** ItemTotalDto */
export interface OrderTotal { saleItemId: string; name: string; offeredKg: Kg; orderedKg: Kg }
/** OrderTotalsDto. Not final while the sale is open. */
export interface OrderTotals { final: boolean; offeredKg: Kg; orderedKg: Kg; items: OrderTotal[] }
/** SaleOrderDto */
export interface SaleOrder { orderNumber: string; buyerName: string; dropoffPoint: Ref; placedAt: IsoTime; kg: Kg; amount: Riel }
/** SaleOrderPageDto */
export interface SaleOrderPage extends Paged { orders: SaleOrder[] }
/** PackLineDto, ItemPacksDto */
export interface PackLine { name: string; packs: number }
/** SortingBuyerDto */
export interface SortingBuyer { orderNumber: string; buyerName: string; packs: number; lines: PackLine[] }
/** SortingPointDto */
export interface SortingPoint { id: string; name: string; packs: number; items: PackLine[]; buyers: SortingBuyer[] }
/** SortingListDto. Points without orders are left out. */
export interface SortingList { points: SortingPoint[] }
/** CreateExportDto */
export type ExportInput =
  | { type: 'PROVINCE_TOTAL' | 'ORDERS'; format: 'XLSX' | 'PDF' }
  | { type: 'SORTING_LIST'; format: 'XLSX' | 'PDF'; pointId: string };
/** ExportLinkDto. Works without signing in, for 10 minutes. */
export interface ExportLink { url: string; expiresAt: IsoTime }

/** DeliveryDto */
export interface Delivery {
  point: Ref; status: DeliveryStatus; expectedPacks: number; receivedPacks: number | null;
  arrivedAt: IsoTime | null; arrivedBy: string | null; finishedAt: IsoTime | null; finishedBy: string | null;
  orders: number; ordersCollected: number;
  /** Different buyers. Each gets the Ready message when staff press Arrived. */
  buyers: number;
}
/** SaleDeliveriesDto */
export interface SaleDeliveries { saleNumber: string; saleName: string; pickupDate: IsoDate; deliveries: Delivery[] }
/** DeliveryPageDto */
export interface DeliveryPage extends Paged { sales: SaleDeliveries[] }
/** DeliveryDetailDto */
export interface DeliveryDetail extends Delivery { saleNumber: string; saleName: string; pickupDate: IsoDate; items: PackLine[] }
/** ArriveDto */
export interface ArriveInput { receivedPacks: number }
/** ArrivedDto */
export interface ArriveResult { status: DeliveryStatus; expectedPacks: number; receivedPacks: number | null; buyersNotified: number }

/** PickupDto. The phone is only there when the Ready message failed, so staff can call. */
export interface PickupRow {
  orderNumber: string; buyerName: string; packs: number; amount: Riel; status: PartStatus;
  method: PaymentMethod | null; paidAt: IsoTime | null; messageFailed: boolean; phone: string | null;
}
/** PickupPageDto */
export interface PickupPage extends Paged { orders: PickupRow[] }
/** ScanDto. The text in the buyer's QR code. */
export interface ScanInput { token: string }
/** HandoverLineDto */
export interface HandoverLine { name: string; kg: Kg }
/** HandoverPartDto */
export interface HandoverPart {
  id: string; saleNumber: string; saleName: string; status: PartStatus; amount: Riel; lines: HandoverLine[];
}
/** HandoverDto. The amount and packs count only `parts`, which are ready. The buyer pays for `laterParts` another day. */
export interface Handover {
  orderNumber: string; buyerName: string; amount: Riel; packs: number; parts: HandoverPart[]; laterParts: HandoverPart[];
}
/** TakePaymentDto. Every ready part and the amount, as staff saw them. */
export interface HandoverInput { method: PaymentMethod; partIds: string[]; expectedAmount: Riel }
/** PaidDto */
export interface HandoverResult {
  paymentId: string; orderNumber: string; method: PaymentMethod; amount: Riel; packs: number; paidAt: IsoTime;
}
/** MoneyDto */
export interface Money { cash: Riel; khqr: Riel; total: Riel }
/** OrderLeftDto */
export interface OrderLeft { orderNumber: string; buyerName: string; phone: string; packs: number; amount: Riel }
/** FinishSummaryDto. The packs handed over are the delivery's expectedPacks without those of `ordersLeft`. */
export interface PickupSummary { ordersCollected: number; money: Money; ordersLeft: OrderLeft[] }
/** FinishedDto */
export interface FinishResult {
  status: DeliveryStatus; ordersCollected: number; ordersNotCollected: number; money: Money; saleCompleted: boolean;
}

// ---------- Buyer ----------
/** BuyerSignInDto. `Telegram.WebApp.initData`, unchanged. */
export interface BuyerSignInInput { initData: string }
/** BuyerDto */
export interface BuyerMe {
  name: string; username: string | null; phone: string | null; defaultPointId: string | null;
  locale: 'km' | 'en'; canMessage: boolean;
}
/** BuyerSessionDto */
export interface Session { token: string; expiresAt: IsoTime; buyer: BuyerMe }
// The real API does not take a buyer's `name` yet (31 December 2026). It must also keep the name that the buyer typed
// when they sign in again, and not put the one from Telegram back.
/** UpdateBuyerDto */
export interface BuyerMeInput { name?: string; phone?: string | null; defaultPointId?: string | null; locale?: 'km' | 'en'; canMessage?: boolean }

/** BuyerSaleItemDto */
export interface BuyerSaleItem { id: string; name: string; photoUrl: string | null; pricePerKg: Riel; offeredKg: Kg; leftKg: Kg }
/** BuyerSaleDto */
export interface BuyerSale {
  number: string; name: string; province: string; sellingDate: IsoDate; pickupDate: IsoDate; closesAt: IsoTime;
  isOpen: boolean; items: BuyerSaleItem[];
}
/** BuyerSalesDto */
export interface BuyerSales { sales: BuyerSale[] }
/** BuyerPointDto */
export interface DropoffPoint { id: string; name: string; address: string; hours: string; mapUrl: string | null }
/** BuyerPointsDto */
export interface DropoffPoints { points: DropoffPoint[] }

/** PlaceOrderItemDto */
export interface PlaceOrderItem { saleItemId: string; kg: Kg }
/** PlaceOrderSaleDto */
export interface PlaceOrderSale { saleNumber: string; items: PlaceOrderItem[] }
/** PlaceOrderDto */
export interface PlaceOrderInput { dropoffPointId: string; phone: string; sales: PlaceOrderSale[] }

/** BuyerOrderLineDto */
export interface BuyerOrderLine {
  saleItemId: string; name: string; photoUrl: string | null; kg: Kg; pricePerKg: Riel; amount: Riel;
}
/** BuyerOrderPartDto */
export interface BuyerOrderPart {
  saleNumber: string; saleName: string; pickupDate: IsoDate; status: PartStatus; totalKg: Kg; amount: Riel;
  readyAt: IsoTime | null; paidAt: IsoTime | null; paymentMethod: PaymentMethod | null; lines: BuyerOrderLine[];
}
/** BuyerOrderDto */
export interface BuyerOrder {
  number: string; status: OrderStatus; dropoffPoint: DropoffPoint; phone: string;
  totalKg: Kg; totalAmount: Riel; readyKg: Kg; readyAmount: Riel; placedAt: IsoTime; parts: BuyerOrderPart[];
}
/** BuyerOrderPageDto */
export interface BuyerOrderPage extends Paged { orders: BuyerOrder[] }
/** PickupCodeDto */
export interface PickupCode { token: string; orderNumber: string; readyAmount: Riel }

// ---------- Errors ----------
// The API's own definition does not have these yet. They are from SRS 9.1.
export type ErrorCode =
  | 'INVALID_INPUT' | 'NOT_SIGNED_IN' | 'INVALID_TELEGRAM_DATA' | 'FORBIDDEN' | 'WRONG_POINT' | 'ACCOUNT_NOT_SET_UP'
  | 'NOT_FOUND' | 'CODE_NOT_FOUND' | 'INVALID_STATUS' | 'CHANGED' | 'BASKET_CHANGED' | 'AMOUNT_CHANGED'
  | 'ALREADY_PAID' | 'NOT_READY' | 'PICKUP_FINISHED' | 'TOO_MANY_REQUESTS';
export interface ErrorBody { code: ErrorCode; message: string; details?: unknown; requestId: string }
/** What `details.changes` of BASKET_CHANGED holds. */
export type BasketChange =
  | { reason: 'NOT_ENOUGH_LEFT'; saleNumber: string; saleItemId: string; wantedKg: Kg; leftKg: Kg }
  | { reason: 'SALE_CLOSED'; saleNumber: string };
