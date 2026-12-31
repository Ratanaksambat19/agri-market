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
/** A caller who asks for English all the same. */
const { staff: english } = as("distributor", "en");

const SORTING = { type: "SORTING_LIST", pointId: "sen_sok" } as const;

async function download(input: ExportInput, sale = "SO-0031", api = staff) {
  const { url } = await api.createExport(sale, input);
  // No token and another cookie, like a phone that opens the link in another app.
  const answer = await request(url, {}, "another");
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

/** How many pages it has. The letters are in it as drawings, so the words are checked in the Excel file, which has the same table. */
async function pdf(input: { type: "PROVINCE_TOTAL" | "ORDERS" } | typeof SORTING, sale?: string) {
  const file = (await download({ ...input, format: "PDF" }, sale)).body.toString("latin1");
  expect(file).toMatch(/^%PDF-1\.\d\n[\s\S]*%%EOF\n$/);
  // Without the font inside, a phone without Khmer letters would show boxes.
  expect(file).toMatch(/\/FontName \/[A-Z]{6}\+NotoSansKhmer/);
  return file.match(/\/Type \/Page\n/g)!.length;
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
    expect(first.url).not.toBe(second.url);
    expect(first.expiresAt).toBe("2026-12-28T09:15:00.000Z");
    const status = async (url: string) => (await request(url)).status;
    expect(await status(first.url.replace(/exports\/[^/]+/, `exports/${crypto.randomUUID()}`))).toBe(404);
    // Opening it twice works, because some phones ask twice.
    expect([await status(first.url), await status(first.url)]).toEqual([200, 200]);
    vi.setSystemTime(Date.parse("2026-12-28T09:10:00+07:00"));
    expect(await status(first.url)).toBe(404);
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
    const { items: totals } = await khmer.getOrderTotals("SO-0031");
    expect(rows.slice(-7)).toEqual([["ទំនិញ", "គីឡូ"], ...totals.map(({ name, orderedKg }) => [name, orderedKg]), ["សរុប", 212]]);
    expect(JSON.stringify(rows)).not.toContain("Dara");
  });

  it("has every order", async () => {
    const rows = await excel({ type: "ORDERS" });
    const header = rows.findIndex(([first]) => first === "លេខ");
    const orders = rows.slice(header + 1, -1);
    expect(orders).toHaveLength(52);
    expect(orders[0][0]).toBe("0092");
    expect(orders.find(([number]) => number === "0147")).toEqual([
      "0147", "Dara", "សែនសុខ", "11:40", "ត្រកួន 2, សណ្ដែកកួរ 1, ត្រសក់ 2", 5, 15_500,
    ]);
    // Empty cells are left out here.
    expect(rows.at(-1)).toEqual(["សរុប", "52", 212, 652_500]);
    expect(JSON.stringify(rows)).not.toContain("+855");
  });

  it("has the packs of each buyer at one point", async () => {
    const rows = await excel(SORTING);
    const { points: [{ buyers: list }] } = await staff.getSortingList("SO-0031", { pointId: "sen_sok" });
    expect(rows.slice(-30, -1).map(([number, , , packs]) => [number, packs])).toEqual(list.map(({ orderNumber, packs }) => [orderNumber, packs]));
    expect(rows.at(-1)).toEqual(["សរុប", "29", 121]);
    expect(rows).toContainEqual(["ចំណុចទទួលទំនិញ: សែនសុខ"]);
  });

  it("is in Khmer, also for someone who uses the app in English", async () => {
    const rows = await excel({ type: "PROVINCE_TOTAL" }, "SO-0031", english);
    expect(rows).toEqual(await excel({ type: "PROVINCE_TOTAL" }, "SO-0031", khmer));
    expect(rows.slice(0, 5)).toEqual([
      ["បរិមាណសរុបសម្រាប់ខេត្ត"], ["ការលក់: SO-0031, បន្លែចម្រុះ"], ["ខេត្ត: កំពង់ធំ"], ["ថ្ងៃលក់: 28 ធ្នូ 2026"], ["ថ្ងៃមកទទួល: 29 ធ្នូ 2026"],
    ]);
    // Nothing but the number of the sale is in Latin letters.
    expect(JSON.stringify(rows).replaceAll("SO-0031", "")).not.toMatch(/[A-Za-z]/);
  });

  it("can hold any letter in a name", async () => {
    const { state } = getSession("names");
    const name = `<b>"R&D"</b>\u0007`;
    state.sales.find(({ number }) => number === "SO-0031")!.name = { km: name, en: name };
    const headers = { Authorization: "Bearer distributor", "Content-Type": "application/json" };
    const body = JSON.stringify({ type: "ORDERS", format: "XLSX" });
    const link = await (await request("/api/v1/staff/sales/SO-0031/exports", { method: "POST", headers, body }, "names")).json();
    const files = unzip(Buffer.from(await (await request(link.url)).arrayBuffer()));
    expect(files["xl/sharedStrings.xml"]).toContain("SO-0031, &lt;b&gt;&quot;R&amp;D&quot;&lt;/b&gt; </t>");
  });
});

it("the PDF file has a Khmer font in it, and as many pages as it needs", async () => {
  expect(await pdf({ type: "PROVINCE_TOTAL" })).toBe(1);
  expect(await pdf({ type: "ORDERS" })).toBe(2);
  expect(await pdf(SORTING)).toBe(2);
});

it("a file of an open sale says that the numbers are not final", async () => {
  const note = ["ការលក់នៅដំណើរការ ដូច្នេះចំនួនទាំងនេះមិនទាន់ចុងក្រោយទេ។"];
  expect(await excel({ type: "PROVINCE_TOTAL" })).not.toContainEqual(note);
  await load("day1");
  expect(await excel({ type: "PROVINCE_TOTAL" })).toContainEqual(note);
});
