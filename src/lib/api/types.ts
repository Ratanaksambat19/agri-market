// The one data boundary. A real backend replaces the mock by implementing BuyerApi.
// Money is whole riel, quantity is whole kg, times are epoch milliseconds.

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "packing"
  | "on_the_way"
  | "ready_for_pickup"
  | "collected"
  | "expired"
  | "not_collected";

export interface Buyer {
  name: string;
  username: string | null;
  photoUrl?: string;
  /** False when the buyer did not allow bot messages. */
  canMessage: boolean;
}

export interface SaleProduct {
  id: string;
  name: string;
  image: string;
  pricePerKg: number;
  offeredKg: number;
  leftKg: number;
}

export interface Sale {
  number: string;
  name: string;
  province: string;
  openedAt: number;
  closesAt: number;
  /** Start of the pickup day in Phnom Penh. */
  pickupDate: number;
  isOpen: boolean;
  products: SaleProduct[];
}

export interface DropoffPoint {
  id: string;
  number: number;
  name: string;
  address: string;
  hours: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  kg: number;
  pricePerKg: number;
}

export interface Order {
  number: string;
  saleNumber: string;
  saleName: string;
  items: OrderItem[];
  totalKg: number;
  total: number;
  dropoffPoint: DropoffPoint;
  phone: string;
  pickupDate: number;
  status: OrderStatus;
  holdExpiresAt: number;
  paidAt: number | null;
  /** Random token for the pickup QR. Null until the order is ready for pickup. */
  pickupToken: string | null;
}

export interface CreateOrderInput {
  saleNumber: string;
  items: { productId: string; kg: number }[];
  dropoffPointId: string;
  phone: string;
}

/** A product that no longer has the quantity the buyer chose. */
export interface QuantityChange {
  productId: string;
  name: string;
  wantedKg: number;
  leftKg: number;
}

export type ApiErrorCode =
  | "NOT_SIGNED_IN"
  | "NOT_FOUND"
  | "INVALID_ORDER"
  | "SALE_CLOSED"
  | "NOT_ENOUGH_LEFT"
  | "INVALID_STATUS";

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly changes: QuantityChange[] = [],
  ) {
    super(code);
    this.name = "ApiError";
  }
}

export interface BuyerApi {
  getBuyer(): Promise<Buyer | null>;
  signIn(buyer: Buyer): Promise<Buyer>;
  /** Open sales, soonest closing first. */
  getOpenSales(): Promise<Sale[]>;
  /** One sale, open or closed. */
  getSale(number: string): Promise<Sale>;
  getDropoffPoints(): Promise<DropoffPoint[]>;
  /** Checks the quantity left again, then holds the goods for 10 minutes. */
  createOrder(input: CreateOrderInput): Promise<Order>;
  /** Newest first. Expired orders are left out. */
  getOrders(): Promise<Order[]>;
  getOrder(number: string): Promise<Order>;
  /** Opens the banking app. The payment is confirmed later, by the server. */
  startPayment(orderNumber: string): Promise<void>;
}
