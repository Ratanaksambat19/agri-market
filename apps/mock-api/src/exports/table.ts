import type { ExportInput } from "@agri/api";
import { isoDate } from "../clock";
import { itemName, type View } from "../request";
import { partAmount, partKg, partsOfSale, sum, type StoredSale, type Text } from "../state";
import { orderTotals, pickupDate, pointRef, provinceRef, saleOrders, sortingPoint } from "../views/sales";
import { canPrint } from "./pdf";

/** What an export file holds. xlsx.ts and pdf.ts only draw it. */
export interface Table {
  title: string;
  /** Lines between the title and the table. */
  facts: string[];
  /** The width counts letters and is only for the PDF. */
  columns: { title: string; width: number; isNumber?: boolean }[];
  rows: (string | number)[][];
  /** The last row. */
  total: (string | number)[];
}

const words = {
  amount: { km: "ទឹកប្រាក់ (រៀល)", en: "Amount (riel)" },
  buyer: { km: "អ្នកទិញ", en: "Buyer" },
  goods: { km: "ទំនិញ", en: "Items" },
  item: { km: "ទំនិញ", en: "Item" },
  kg: { km: "គីឡូ", en: "Kg" },
  madeAt: { km: "ធ្វើនៅ", en: "Made" },
  notFinal: {
    km: "ការលក់នៅបើក ដូច្នេះចំនួនទាំងនេះមិនទាន់ចុងក្រោយទេ។",
    en: "The sale is still open, so these numbers are not final.",
  },
  order: { km: "លេខ", en: "Order" },
  ordered: { km: "ម៉ោង", en: "Ordered" },
  orders: { km: "ការបញ្ជាទិញ", en: "Orders" },
  packs: { km: "កញ្ចប់", en: "Packs" },
  pickupDay: { km: "ថ្ងៃមកយក", en: "Pickup day" },
  point: { km: "ចំណុចទទួលទំនិញ", en: "Drop-off point" },
  province: { km: "ខេត្ត", en: "Province" },
  provinceTotal: { km: "ចំនួនសរុបសម្រាប់ខេត្ត", en: "Total for the province" },
  sale: { km: "ការលក់", en: "Sale" },
  sellingDay: { km: "ថ្ងៃលក់", en: "Selling day" },
  sorting: { km: "តម្រៀបតាមអ្នកទិញ", en: "Sort by buyer" },
  total: { km: "សរុប", en: "Total" },
} satisfies Record<string, Text>;

const clockTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Phnom_Penh", hour: "2-digit", minute: "2-digit" });

/** The PDF has no Khmer letters, so there an item with only a Khmer name shows its code, such as VEG-007. */
function readable(view: View, sale: StoredSale): StoredSale {
  const plain = (name: Text, instead: string) => (canPrint(name.en) ? name : { km: instead, en: instead });
  const code = (id: string) => view.state.items.find((item) => item.id === id)?.code ?? id;
  return {
    ...sale,
    name: plain(sale.name, ""),
    items: sale.items.map((item) => ({ ...item, name: plain({ ...item.name, en: itemName(view, item.name) }, code(item.itemId)) })),
  };
}

/** The same orders as on the screens. No phone numbers, and no buyers in PROVINCE_TOTAL (SRS 12). */
export function exportTable(caller: View, original: StoredSale, input: ExportInput): Table {
  const isPdf = input.format === "PDF";
  const view: View = isPdf ? { ...caller, text: ({ en }) => en } : caller;
  const sale = isPdf ? readable(view, original) : original;
  const { state, text } = view;
  const word = (key: keyof typeof words) => text(words[key]);
  const now = state.clock.now();

  const about = [
    `${word("sale")}: ${[sale.number, text(sale.name)].filter(Boolean).join(", ")}`,
    `${word("province")}: ${provinceRef(view, sale.provinceId).name}`,
    `${word("sellingDay")}: ${sale.sellingDate}`,
    `${word("pickupDay")}: ${pickupDate(sale)}`,
    ...(input.type === "SORTING_LIST" ? [`${word("point")}: ${pointRef(view, input.pointId).name}`] : []),
    `${word("madeAt")}: ${isoDate(now)} ${clockTime.format(now)}`,
    ...(sale.status === "open" ? [word("notFinal")] : []),
  ];

  if (input.type === "PROVINCE_TOTAL") {
    const rows = orderTotals(view, sale).items.map(({ name, orderedKg }) => [name, orderedKg]);
    return {
      title: word("provinceTotal"),
      facts: about,
      columns: [{ title: word("item"), width: 40 }, { title: word("kg"), width: 8, isNumber: true }],
      rows,
      total: [word("total"), sum(sale.items, (item) => item.orderedKg)],
    };
  }

  // On paper, a number must never be on another line than its name. A no-break space keeps them together.
  const gap = isPdf ? "\u00a0" : " ";
  const goods = (lines: { name: string; packs: number }[]) => lines.map(({ name, packs }) => `${name}${gap}${packs}`).join(", ");

  if (input.type === "SORTING_LIST") {
    const rows = sortingPoint(view, sale, input.pointId).buyers;
    return {
      title: word("sorting"),
      facts: about,
      columns: [
        { title: word("order"), width: 7 },
        { title: word("buyer"), width: 18 },
        { title: word("goods"), width: 55 },
        { title: word("packs"), width: 7, isNumber: true },
      ],
      rows: rows.map(({ orderNumber, buyerName, lines, packs }) => [orderNumber, buyerName, goods(lines), packs]),
      total: [word("total"), String(rows.length), "", sum(rows, ({ packs }) => packs)],
    };
  }

  // By number, because it is easier to find an order on paper. The screen shows the newest first.
  const rows = saleOrders(view, sale).sort((a, b) => a.orderNumber.localeCompare(b.orderNumber));
  const lines = new Map(state.points.flatMap(({ id }) => sortingPoint(view, sale, id).buyers).map((row) => [row.orderNumber, row.lines]));
  const parts = partsOfSale(state, sale.number).map(({ part }) => part);
  return {
    title: word("orders"),
    facts: about,
    columns: [
      { title: word("order"), width: 6 },
      { title: word("buyer"), width: 11 },
      { title: word("point"), width: 17 },
      { title: word("ordered"), width: 7 },
      { title: word("goods"), width: 27 },
      { title: word("kg"), width: 5, isNumber: true },
      { title: word("amount"), width: 13, isNumber: true },
    ],
    rows: rows.map(({ orderNumber, buyerName, dropoffPoint, placedAt, kg, amount }) => [
      orderNumber,
      buyerName,
      dropoffPoint.name,
      clockTime.format(Date.parse(placedAt)),
      goods(lines.get(orderNumber) ?? []),
      kg,
      amount,
    ]),
    total: [word("total"), String(rows.length), "", "", "", sum(parts, partKg), sum(parts, partAmount)],
  };
}
