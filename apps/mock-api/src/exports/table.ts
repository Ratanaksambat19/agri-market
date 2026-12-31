import type { ExportInput } from "@agri/api";
import { isoDate } from "../clock";
import type { View } from "../request";
import { partAmount, partKg, partsOfSale, sum, type StoredSale } from "../state";
import { orderTotals, pickupDate, pointRef, provinceRef, saleOrders, sortingPoint } from "../views/sales";

/** What an export file holds. xlsx.ts and pdf.ts only draw it. */
export interface Table {
  title: string;
  /** Lines between the title and the table. */
  facts: string[];
  /** The width is a share of the page, and only for the PDF. */
  columns: { title: string; width: number; isNumber?: boolean }[];
  rows: (string | number)[][];
  /** The last row. */
  total: (string | number)[];
}

/** The files are for the province and for work on paper, so they are in Khmer whatever language the screen has (PRD ORDER-2, 3). */
const words = {
  amount: "ទឹកប្រាក់ (រៀល)",
  buyer: "អ្នកទិញ",
  goods: "ទំនិញ",
  kg: "គីឡូ",
  madeAt: "ធ្វើនៅ",
  notFinal: "ការលក់នៅដំណើរការ ដូច្នេះចំនួនទាំងនេះមិនទាន់ចុងក្រោយទេ។",
  order: "លេខ",
  ordered: "ម៉ោង",
  orders: "ការបញ្ជាទិញ",
  packs: "កញ្ចប់",
  pickupDay: "ថ្ងៃមកទទួល",
  point: "ចំណុចទទួលទំនិញ",
  province: "ខេត្ត",
  provinceTotal: "បរិមាណសរុបសម្រាប់ខេត្ត",
  sale: "ការលក់",
  sellingDay: "ថ្ងៃលក់",
  sorting: "រៀបចំតាមអ្នកទិញ",
  total: "សរុប",
};

const clockTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Phnom_Penh", hour: "2-digit", minute: "2-digit" });

const longDate = new Intl.DateTimeFormat("km-KH-u-nu-latn", { timeZone: "Asia/Phnom_Penh", day: "numeric", month: "long", year: "numeric" });
/** "30 ធ្នូ 2026". The date is a day in Cambodia. */
const day = (date: string) => longDate.format(Date.parse(`${date}T12:00:00+07:00`));

/** The same orders as on the screens. No phone numbers, and no buyers in PROVINCE_TOTAL (SRS 12). */
export function exportTable(caller: View, sale: StoredSale, input: ExportInput): Table {
  const view: View = { ...caller, text: ({ km }) => km };
  const { state, text } = view;
  const now = state.clock.now();

  const about = [
    `${words.sale}: ${[sale.number, text(sale.name)].filter(Boolean).join(", ")}`,
    `${words.province}: ${provinceRef(view, sale.provinceId).name}`,
    `${words.sellingDay}: ${day(sale.sellingDate)}`,
    `${words.pickupDay}: ${day(pickupDate(sale))}`,
    ...(input.type === "SORTING_LIST" ? [`${words.point}: ${pointRef(view, input.pointId).name}`] : []),
    `${words.madeAt}: ${day(isoDate(now))}, ${words.ordered} ${clockTime.format(now)}`,
    ...(sale.status === "open" ? [words.notFinal] : []),
  ];

  if (input.type === "PROVINCE_TOTAL") {
    const rows = orderTotals(view, sale).items.map(({ name, orderedKg }) => [name, orderedKg]);
    return {
      title: words.provinceTotal,
      facts: about,
      columns: [{ title: words.goods, width: 40 }, { title: words.kg, width: 8, isNumber: true }],
      rows,
      total: [words.total, sum(sale.items, (item) => item.orderedKg)],
    };
  }

  // On paper, a number must never be on another line than its name. A no-break space keeps them together.
  const gap = input.format === "PDF" ? "\u00a0" : " ";
  const goods = (lines: { name: string; packs: number }[]) => lines.map(({ name, packs }) => `${name}${gap}${packs}`).join(", ");

  if (input.type === "SORTING_LIST") {
    const rows = sortingPoint(view, sale, input.pointId).buyers;
    return {
      title: words.sorting,
      facts: about,
      columns: [
        { title: words.order, width: 7 },
        { title: words.buyer, width: 18 },
        { title: words.goods, width: 55 },
        { title: words.packs, width: 7, isNumber: true },
      ],
      rows: rows.map(({ orderNumber, buyerName, lines, packs }) => [orderNumber, buyerName, goods(lines), packs]),
      total: [words.total, String(rows.length), "", sum(rows, ({ packs }) => packs)],
    };
  }

  // By number, because it is easier to find an order on paper. The screen shows the newest first.
  const rows = saleOrders(view, sale).sort((a, b) => a.orderNumber.localeCompare(b.orderNumber));
  const lines = new Map(state.points.flatMap(({ id }) => sortingPoint(view, sale, id).buyers).map((row) => [row.orderNumber, row.lines]));
  const parts = partsOfSale(state, sale.number).map(({ part }) => part);
  return {
    title: words.orders,
    facts: about,
    columns: [
      { title: words.order, width: 6 },
      { title: words.buyer, width: 11 },
      { title: words.point, width: 17 },
      { title: words.ordered, width: 7 },
      { title: words.goods, width: 27 },
      { title: words.kg, width: 5, isNumber: true },
      { title: words.amount, width: 13, isNumber: true },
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
    total: [words.total, String(rows.length), "", "", "", sum(parts, partKg), sum(parts, partAmount)],
  };
}
