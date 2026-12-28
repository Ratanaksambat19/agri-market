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

export type SaleStatus = 'draft' | 'open' | 'closed' | 'completed';
export type DeliveryStatus =
  | 'waiting_goods' | 'packing' | 'on_the_way' | 'arrived' | 'ready_for_pickup' | 'finished' | 'skipped';
/** What the sales list shows. The server works it out (SRS 7.1). */
export type ShownStatus = SaleStatus | 'packing' | 'on_the_way' | 'arrived' | 'ready_for_pickup';
export type PartStatus = 'ordered' | 'ready_for_pickup' | 'paid' | 'not_collected';
export type OrderStatus = 'ordered' | 'partly_ready' | 'ready_for_pickup' | 'paid' | 'past';
export type PaymentMethod = 'CASH' | 'KHQR';

export interface Page<T> { items: T[]; nextCursor: string | null }
export interface Ref { id: string; name: string }

// ---------- Staff ----------
export interface StaffMe {
  name: string;
  username: string;
  role: { key: string; name: string }; // for display only
  points: Ref[];
  permissions: Partial<Record<Permission, Scope>>;
}

export interface Item { id: string; code: string; name: string; photoUrl: string | null; pricePerKg: Riel; usualKg: Kg; hidden: boolean }
export interface ItemInput { name: string; photoKey?: string | null; pricePerKg: Riel; usualKg: Kg; hidden?: boolean }
export interface UploadInput { contentType: 'image/jpeg' | 'image/png' | 'image/webp'; size: number }
export interface UploadLink { uploadUrl: string; photoKey: string }

export interface SaleItem { id: string; itemId: string; name: string; photoUrl: string | null; pricePerKg: Riel; offeredKg: Kg; orderedKg: Kg }
export interface SalePoint { point: Ref; status: DeliveryStatus; buyers: number; packs: number }
export interface SaleSummary {
  number: string; name: string; province: Ref | null; status: SaleStatus; shownStatus: ShownStatus;
  sellingDate: IsoDate | null; pickupDate: IsoDate | null; closesAt: IsoTime | null;
  offeredKg: Kg; orderedKg: Kg; buyers: number; totalAmount: Riel;
  ordersPaid: number; ordersNotCollected: number;
}
export interface SaleDetail extends SaleSummary {
  version: number; items: SaleItem[]; points: SalePoint[]; channelPost: 'none' | 'pending' | 'posted' | 'failed';
}
/** Every field is optional while the sale is a draft. Opening it checks them all. */
export interface DraftInput {
  name?: string; provinceId?: string; sellingDate?: IsoDate; closingTime?: string;
  items?: { itemId: string; offeredKg: Kg }[]; version?: number;
}

export interface OrderTotal { saleItemId: string; name: string; photoUrl: string | null; offeredKg: Kg; orderedKg: Kg }
export interface SaleOrderRow { orderNumber: string; buyerName: string; point: Ref; placedAt: IsoTime; kg: Kg; amount: Riel; status: PartStatus }
export interface SortingRow { orderNumber: string; buyerName: string; packs: number; lines: { name: string; packs: number }[] }
export type ExportInput =
  | { type: 'PROVINCE_TOTAL' | 'ORDERS'; format: 'XLSX' | 'PDF' }
  | { type: 'SORTING_LIST'; format: 'XLSX' | 'PDF'; pointId: string };
export interface ExportLink { downloadUrl: string; expiresAt: IsoTime }

export interface DeliverySummary {
  saleNumber: string; saleName: string; province: Ref; pickupDate: IsoDate; point: Ref; status: DeliveryStatus;
  expectedPacks: number; receivedPacks: number | null; orders: number; ordersPaid: number;
}
export interface DeliveryDetail extends DeliverySummary {
  items: { name: string; photoUrl: string | null; packs: number }[]; arrivedAt: IsoTime | null; arrivedBy: string | null;
}
export interface ArriveInput { receivedPacks: number }
export interface ArriveResult { status: DeliveryStatus; expectedPacks: number; receivedPacks: number; buyersNotified: number }

export interface PickupRow {
  orderNumber: string; buyerName: string; packs: number; amount: Riel; status: PartStatus;
  method: PaymentMethod | null; messageFailed: boolean; phone: string | null; // phone only when messageFailed
}
export interface HandoverPart {
  id: string; saleNumber: string; saleName: string; status: PartStatus; amount: Riel;
  lines: { name: string; photoUrl: string | null; kg: Kg }[];
}
export interface Handover { orderNumber: string; buyerName: string; amount: Riel; packs: number; parts: HandoverPart[]; laterParts: HandoverPart[] }
export interface HandoverInput { method: PaymentMethod; partIds: string[]; expectedAmount: Riel }
export interface HandoverResult { orderNumber: string; amount: Riel; method: PaymentMethod; paidAt: IsoTime }
export interface PickupSummary {
  orders: number; ordersPaid: number; packsHandedOver: number; cash: Riel; khqr: Riel; total: Riel;
  remaining: { orderNumber: string; buyerName: string; phone: string; packs: number; amount: Riel }[];
}

// ---------- Buyer ----------
export interface BuyerMe {
  name: string; username: string | null; photoUrl: string | null;
  phone: string | null; defaultPointId: string | null; locale: 'km' | 'en'; canMessage: boolean;
}
export type BuyerMeInput = Partial<Pick<BuyerMe, 'phone' | 'defaultPointId' | 'locale' | 'canMessage'>>;
export interface Session { token: string; expiresAt: IsoTime; buyer: BuyerMe }

export interface BuyerSaleItem { id: string; name: string; photoUrl: string | null; pricePerKg: Riel; offeredKg: Kg; leftKg: Kg }
export interface BuyerSale { number: string; name: string; province: string; closesAt: IsoTime; pickupDate: IsoDate; isOpen: boolean; items: BuyerSaleItem[] }
export interface DropoffPoint { id: string; name: string; address: string; hours: string; mapUrl: string }

export interface PlaceOrderInput {
  dropoffPointId: string; phone: string;
  sales: { saleNumber: string; items: { saleItemId: string; kg: Kg }[] }[];
}
export type BasketChange =
  | { reason: 'NOT_ENOUGH_LEFT'; saleNumber: string; saleItemId: string; wantedKg: Kg; leftKg: Kg }
  | { reason: 'SALE_CLOSED'; saleNumber: string };

export interface BuyerOrderPart {
  saleNumber: string; saleName: string; pickupDate: IsoDate; status: PartStatus; amount: Riel; kg: Kg;
  readyAt: IsoTime | null; paidAt: IsoTime | null; method: PaymentMethod | null;
  lines: { name: string; photoUrl: string | null; kg: Kg; amount: Riel }[];
}
export interface BuyerOrder {
  number: string; status: OrderStatus; dropoffPoint: DropoffPoint; placedAt: IsoTime;
  totalKg: Kg; totalAmount: Riel; readyKg: Kg; readyAmount: Riel; parts: BuyerOrderPart[];
}
export interface PickupCode { token: string; orderNumber: string; readyAmount: Riel }

// ---------- Errors ----------
export type ErrorCode =
  | 'INVALID_INPUT' | 'NOT_SIGNED_IN' | 'INVALID_TELEGRAM_DATA' | 'FORBIDDEN' | 'WRONG_POINT' | 'ACCOUNT_NOT_SET_UP'
  | 'NOT_FOUND' | 'CODE_NOT_FOUND' | 'INVALID_STATUS' | 'CHANGED' | 'BASKET_CHANGED' | 'AMOUNT_CHANGED'
  | 'ALREADY_PAID' | 'NOT_READY' | 'PICKUP_FINISHED' | 'TOO_MANY_REQUESTS';
export interface ErrorBody { code: ErrorCode; message: string; details?: unknown; requestId: string }
