import type { ExportInput, ExportLink } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { isoTime } from "../clock";
import { Failure } from "../errors";
import { readBody, type Env } from "../request";
import { findPoint, findSale, requireStatus } from "../state";

// MOCK-6: make a real Excel or PDF file. Until then the link gives a small text file.
// No package is needed. An .xlsx file is a zip of five small XML files, and a zip without compression only needs
// crc32 from node:zlib. A one-page PDF is plain text. Write it in English, because its built-in fonts have no Khmer.

const TEN_MINUTES = 10 * 60_000;

export const exports = new Hono<Env>()
  // A15
  .post("/sales/:number/exports", requires("ORDERS.EXPORT"), async (c) => {
    const { state } = c.var;
    const sale = findSale(state, c.req.param("number"));
    const input = await readBody<ExportInput>(c, ["type", "format"]);
    if (!["PROVINCE_TOTAL", "ORDERS", "SORTING_LIST"].includes(input.type)) throw new Failure("INVALID_INPUT", { fields: ["type"] });
    if (!["XLSX", "PDF"].includes(input.format)) throw new Failure("INVALID_INPUT", { fields: ["format"] });
    const parts = [sale.number, input.type];
    if (input.type === "SORTING_LIST") {
      if (!input.pointId) throw new Failure("INVALID_INPUT", { fields: ["pointId"] });
      parts.push(findPoint(state, input.pointId).id);
    }
    requireStatus(sale, "open", "closed", "completed");
    const link: ExportLink = {
      downloadUrl: `/api/v1/mock-files/exports/${parts.join("-")}.${input.format.toLowerCase()}`,
      expiresAt: isoTime(state.clock.now() + TEN_MINUTES),
    };
    return c.json(link, 201);
  });

/** Opened by the browser itself, so there is no token. The mock-session cookie is there. */
export const exportFiles = new Hono<Env>().get("/exports/:file{[\\w.-]+}", (c) => {
  const file = c.req.param("file");
  return c.text(`Sample file for ${file}`, 200, { "Content-Disposition": `attachment; filename="${file}.txt"` });
});
