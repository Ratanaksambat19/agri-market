import type { ExportInput, ExportLink } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { isoTime, type Clock } from "../clock";
import { Failure } from "../errors";
import { toPdf } from "../exports/pdf";
import { exportTable } from "../exports/table";
import { toXlsx } from "../exports/xlsx";
import { readBody, type Env } from "../request";
import { findPoint, findSale, requireStatus } from "../state";

// The file is made when it is asked for, and then waits behind a link with a random key. The browser opens the link
// itself, so it sends no token, and a phone may open it in another app that has no cookies either.

const TEN_MINUTES = 10 * 60_000;
/** The oldest go first, so the server never fills its memory. */
const MAX_FILES = 100;

const NAMES: Record<ExportInput["type"], string> = { PROVINCE_TOTAL: "province-total", ORDERS: "orders", SORTING_LIST: "sorting" };
const TYPES: Record<ExportInput["format"], string> = {
  XLSX: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  PDF: "application/pdf",
};

interface ExportFile {
  name: string;
  contentType: string;
  body: Uint8Array<ArrayBuffer>;
  /** On the clock of the session that made it. */
  expiresAt: number;
  clock: Clock;
}

const files = new Map<string, ExportFile>();

export const exports = new Hono<Env>()
  // A15
  .post("/sales/:number/exports", requires("ORDERS.EXPORT"), async (c) => {
    const { state } = c.var;
    const input = await readBody<ExportInput>(c, ["type", "format"]);
    const sale = findSale(state, c.req.param("number"));
    if (!Object.hasOwn(NAMES, input.type)) throw new Failure("INVALID_INPUT", { fields: ["type"] });
    if (!Object.hasOwn(TYPES, input.format)) throw new Failure("INVALID_INPUT", { fields: ["format"] });
    const parts = [sale.number, NAMES[input.type]];
    if (input.type === "SORTING_LIST") {
      if (!input.pointId) throw new Failure("INVALID_INPUT", { fields: ["pointId"] });
      parts.push(findPoint(state, input.pointId).id.replaceAll("_", "-"));
    }
    requireStatus(sale, "open", "closed", "completed");

    const table = exportTable(c.var, sale, input);
    const name = `${parts.join("-")}.${input.format.toLowerCase()}`;
    const expiresAt = state.clock.now() + TEN_MINUTES;
    const key = crypto.randomUUID();
    files.set(key, {
      name,
      contentType: TYPES[input.format],
      body: new Uint8Array(input.format === "PDF" ? toPdf(table) : toXlsx(table, sale.number)),
      expiresAt,
      clock: state.clock,
    });
    if (files.size > MAX_FILES) files.delete(files.keys().next().value!);
    // The name is also in the address, because some phones take it from there.
    const link: ExportLink = { downloadUrl: `/api/v1/mock-files/exports/${key}/${name}`, expiresAt: isoTime(expiresAt) };
    return c.json(link, 201);
  });

export const exportFiles = new Hono<Env>().get("/exports/:key/:name", (c) => {
  const key = c.req.param("key");
  const file = files.get(key);
  if (!file || file.name !== c.req.param("name")) throw new Failure("NOT_FOUND");
  if (file.expiresAt <= file.clock.now()) {
    files.delete(key);
    throw new Failure("NOT_FOUND");
  }
  return c.body(file.body, 200, {
    "Content-Type": file.contentType,
    // Without "attachment", a phone would show the PDF in place of the app.
    "Content-Disposition": `attachment; filename="${file.name}"`,
    "Content-Length": String(file.body.byteLength),
    "X-Content-Type-Options": "nosniff",
  });
});
