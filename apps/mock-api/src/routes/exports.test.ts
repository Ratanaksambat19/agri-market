import type { ExportInput } from "@agri/api";
import { crc32 } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession } from "../sessions";
import { as, load, request, withMockServer } from "../testing";

withMockServer();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T09:00:00+07:00") });
  return load("day1-closed");
});
afterEach(() => vi.useRealTimers());

const { staff } = as("distributor");
const { staff: khmer } = as("distributor", "km");

const SORTING = { type: "SORTING_LIST", pointId: "sen_sok" } as const;

async function download(input: ExportInput, sale = "SO-0031", api = staff) {
  const { downloadUrl } = await api.createExport(sale, input);
  // No token and another cookie, like a phone that opens the link in another app.
  const answer = await request(downloadUrl, {}, "another");
  expect(answer.status).toBe(200);
  return { headers: answer.headers, body: Buffer.from(await answer.arrayBuffer()) };
}

/** Reads the files in a zip without compression, and checks what a phone would check. */
function unzip(zip: Buffer): Record<string, string> {
  const files: Record<string, string> = {};
  const end = zip.length - 22;
  expect(zip.toString("latin1", end, end + 4)).toBe("PK\x05\x06");
  let at = zip.readUInt32LE(end + 16);
  for (let index = 0; index < zip.readUInt16LE(end + 10); index++) {
    expect(zip.toString("latin1", at, at + 4)).toBe("PK\x01\x02");
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    const start = zip.readUInt32LE(at + 42) + 30 + nameLength;
    const body = zip.subarray(start, start + zip.readUInt32LE(at + 24));
    expect(crc32(body)).toBe(zip.readUInt32LE(at + 16));
    files[name] = body.toString();
    at += 46 + nameLength;
  }
  expect(at).toBe(end);
  return files;
}

const decode = (xml: string) => xml.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");

/** The cells of each row. Numbers stay numbers. */
async function excel(input: { type: "PROVINCE_TOTAL" | "ORDERS" } | typeof SORTING, sale?: string, api = staff) {
  const files = unzip((await download({ ...input, format: "XLSX" }, sale, api)).body);
  const texts = [...files["xl/sharedStrings.xml"].matchAll(/<t [^>]*>([^<]*)<\/t>/g)].map(([, text]) => decode(text));
  return [...files["xl/worksheets/sheet1.xml"].matchAll(/<row [^>]*>(.*?)<\/row>/g)].map(([, row]) =>
    [...row.matchAll(/<c [^>]*?( t="s")?><v>(\d+)<\/v>/g)].map(([, isText, value]) => (isText ? texts[Number(value)] : Number(value))),
  );
}

/** The text of each page, one line for each line. Also checks that the list of places is right. */
async function pdf(input: { type: "PROVINCE_TOTAL" | "ORDERS" } | typeof SORTING, sale?: string, api = staff) {
  const file = (await download({ ...input, format: "PDF" }, sale, api)).body.toString("latin1");
  const table = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(file)![1]);
  expect(file.slice(table, table + 5)).toBe("xref\n");
  const places = [...file.slice(table).matchAll(/^(\d{10}) 00000 n $/gm)].map(([, place]) => Number(place));
  places.forEach((place, index) => expect(file.slice(place).startsWith(`${index + 1} 0 obj\n`)).toBe(true));
  return [...file.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)].map(([, length, content]) => {
    expect(content.length).toBe(Number(length));
    return [...content.matchAll(/\((.*)\) Tj/g)].map(([, text]) => text.replace(/\\(.)/g, "$1"));
  });
}

describe("the link", () => {
  it.each([
    [{ type: "PROVINCE_TOTAL", format: "XLSX" }, "SO-0031-province-total.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    [{ type: "ORDERS", format: "PDF" }, "SO-0031-orders.pdf", "application/pdf"],
    [{ ...SORTING, format: "PDF" }, "SO-0031-sorting-sen-sok.pdf", "application/pdf"],
  ] satisfies [ExportInput, string, string][])("gives the file its name and type: %j", async (input, name, type) => {
    const { headers, body } = await download(input);
    expect(headers.get("Content-Disposition")).toBe(`attachment; filename="${name}"`);
    expect(headers.get("Content-Type")).toBe(type);
    expect(headers.get("Content-Length")).toBe(String(body.length));
  });

  it("cannot be guessed, and works for 10 minutes", async () => {
    const make = () => staff.createExport("SO-0031", { type: "ORDERS", format: "PDF" });
    const [first, second] = [await make(), await make()];
    expect(first.downloadUrl).not.toBe(second.downloadUrl);
    expect(first.expiresAt).toBe("2026-12-28T09:15:00.000Z");
    const status = async (url: string) => (await request(url)).status;
    expect(await status(first.downloadUrl.replace(/exports\/[^/]+/, `exports/${crypto.randomUUID()}`))).toBe(404);
    expect(await status(first.downloadUrl.replace("orders", "sorting"))).toBe(404);
    // Opening it twice works, because some phones ask twice.
    expect([await status(first.downloadUrl), await status(first.downloadUrl)]).toEqual([200, 200]);
    vi.setSystemTime(Date.parse("2026-12-28T09:10:00+07:00"));
    expect(await status(first.downloadUrl)).toBe(404);
  });

  it("is refused for a draft, and for a wrong request", async () => {
    const attempt = (sale: string, input: unknown) => staff.createExport(sale, input as ExportInput);
    const wrong = (field: string) => ({ status: 400, code: "INVALID_INPUT", details: { fields: [field] } });
    await expect(attempt("SO-0033", { type: "ORDERS", format: "PDF" })).rejects.toMatchObject({ status: 409, code: "INVALID_STATUS" });
    await expect(attempt("SO-0031", { type: "toString", format: "PDF" })).rejects.toMatchObject(wrong("type"));
    await expect(attempt("SO-0031", { type: "ORDERS", format: "CSV" })).rejects.toMatchObject(wrong("format"));
    await expect(attempt("SO-0031", { type: "SORTING_LIST", format: "PDF" })).rejects.toMatchObject(wrong("pointId"));
    await expect(attempt("SO-0031", { type: "SORTING_LIST", format: "PDF", pointId: "moon" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("the Excel file", () => {
  it("has the total of each item for the province, and no buyers", async () => {
    const rows = await excel({ type: "PROVINCE_TOTAL" });
    const totals = await staff.getOrderTotals("SO-0031");
    expect(rows.slice(-7)).toEqual([["Item", "Kg"], ...totals.map(({ name, orderedKg }) => [name, orderedKg]), ["Total", 212]]);
    expect(JSON.stringify(rows)).not.toContain("Dara");
  });

  it("has every order", async () => {
    const rows = await excel({ type: "ORDERS" });
    const header = rows.findIndex(([first]) => first === "Order");
    const orders = rows.slice(header + 1, -1);
    expect(orders).toHaveLength(52);
    expect(orders[0][0]).toBe("0092");
    expect(orders.find(([number]) => number === "0147")).toEqual([
      "0147", "Dara", "Sen Sok", "11:40", "Morning glory 2, Long beans 1, Cucumber 2", 5, 15_500,
    ]);
    // Empty cells are left out here.
    expect(rows.at(-1)).toEqual(["Total", "52", 212, 652_500]);
    expect(JSON.stringify(rows)).not.toContain("+855");
  });

  it("has the packs of each buyer at one point", async () => {
    const rows = await excel(SORTING);
    const list = await staff.getSortingList("SO-0031", { pointId: "sen_sok" });
    expect(rows.slice(-30, -1).map(([number, , , packs]) => [number, packs])).toEqual(list.map(({ orderNumber, packs }) => [orderNumber, packs]));
    expect(rows.at(-1)).toEqual(["Total", "29", 121]);
    expect(rows).toContainEqual(["Drop-off point: Sen Sok"]);
  });

  it("is in the caller's language", async () => {
    const rows = await excel({ type: "PROVINCE_TOTAL" }, "SO-0031", khmer);
    expect(rows.at(-6)![0]).toBe("ត្រកួន");
  });

  it("can hold any letter in a name", async () => {
    const { state } = getSession("names");
    const name = `<b>"R&D"</b>\u0007`;
    state.sales.find(({ number }) => number === "SO-0031")!.name = { km: name, en: name };
    const headers = { Authorization: "Bearer distributor", "Content-Type": "application/json" };
    const body = JSON.stringify({ type: "ORDERS", format: "XLSX" });
    const link = await (await request("/api/v1/staff/sales/SO-0031/exports", { method: "POST", headers, body }, "names")).json();
    const files = unzip(Buffer.from(await (await request(link.downloadUrl)).arrayBuffer()));
    expect(files["xl/sharedStrings.xml"]).toContain("SO-0031, &lt;b&gt;&quot;R&amp;D&quot;&lt;/b&gt; </t>");
  });
});

describe("the PDF file", () => {
  it("has the same numbers, in English also for a Khmer caller", async () => {
    const [page, ...more] = await pdf({ type: "PROVINCE_TOTAL" }, "SO-0031", khmer);
    expect(more).toEqual([]);
    expect(page[0]).toBe("Total for the province");
    expect(page.find((line) => line.startsWith("Morning glory"))).toMatch(/ \d+$/);
    expect(page.find((line) => line.startsWith("Total  "))).toMatch(/ 212$/);
  });

  it("goes on to more pages, with the titles again", async () => {
    const pages = await pdf({ type: "ORDERS" });
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) expect(page.filter((line) => line.startsWith("Order "))).toHaveLength(1);
    expect(pages.map((page) => page.at(-1))).toEqual(pages.map((_, index) => `Page ${index + 1} of ${pages.length}`));
    const lines = pages.flat();
    expect(lines.filter((line) => /^\d{4} /.test(line))).toHaveLength(52);
    // A name and its number stay on one line.
    expect(lines.find((line) => line.startsWith("0123"))).toContain("Morning glory\u00a04,");
    expect(lines.at(-2)).toMatch(/^Total +52 +212 +652,500$/);
  });

  it("shows the code of an item that has only a Khmer name", async () => {
    const { state } = getSession("khmer");
    const sale = state.sales.find(({ number }) => number === "SO-0031")!;
    sale.items[0].name = { km: "ត្រកួន", en: "ត្រកួន" };
    const headers = { Authorization: "Bearer distributor", "Content-Type": "application/json" };
    const body = JSON.stringify({ type: "PROVINCE_TOTAL", format: "PDF" });
    const link = await (await request("/api/v1/staff/sales/SO-0031/exports", { method: "POST", headers, body }, "khmer")).json();
    const file = await (await request(link.downloadUrl)).text();
    expect(file).toContain("(VEG-001 ");
  });
});

it("a file of an open sale says that the numbers are not final", async () => {
  const note = "The sale is still open, so these numbers are not final.";
  expect((await pdf({ type: "ORDERS" })).flat()).not.toContain(note);
  await load("day1");
  expect((await pdf({ type: "ORDERS" })).flat()).toContain(note);
  expect(await excel({ type: "PROVINCE_TOTAL" })).toContainEqual([note]);
});
