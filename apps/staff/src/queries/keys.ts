/**
 * The name of every saved answer, so a change in one file can refresh what another file loaded:
 * client.invalidateQueries({ queryKey: keys.sales }).
 *
 * A key without its last parts covers all of them: ["sale"] is every sale.
 */
export const keys = {
  me: ["me"],
  /** Add { includeHidden }. */
  items: ["items"],
  /** Add the tab. */
  sales: ["sales"],
  sale: (number?: string) => compact("sale", number),
  provinces: ["provinces"],
  postPreview: (number?: string) => compact("postPreview", number),
  orderTotals: (saleNumber?: string) => compact("orderTotals", saleNumber),
  saleOrders: (saleNumber?: string) => compact("saleOrders", saleNumber),
  sortingList: (saleNumber?: string) => compact("sortingList", saleNumber),
  deliveries: ["deliveries"],
  delivery: (saleNumber?: string, pointId?: string) => compact("delivery", saleNumber, pointId),
  pickupList: (saleNumber?: string, pointId?: string) => compact("pickupList", saleNumber, pointId),
  pickupSummary: (saleNumber?: string, pointId?: string) => compact("pickupSummary", saleNumber, pointId),
  handover: (pointId?: string, orderNumber?: string) => compact("handover", pointId, orderNumber),
  orderGoods: (pointId?: string, orderNumber?: string) => compact("orderGoods", pointId, orderNumber),
};

function compact(...parts: (string | undefined)[]) {
  return parts.filter((part) => part !== undefined);
}

/** Lists refresh this often. Only while the screen is visible, which is what refetchInterval does. */
export const LIVE = 15_000;
