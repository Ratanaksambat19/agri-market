import type { BuyerMeInput, BuyerSignInInput, Session } from "@agri/api";
import { Hono } from "hono";
import { isoTime } from "../clock";
import { Failure } from "../errors";
import { readBody, type Env } from "../request";
import { findPoint, findSale } from "../state";
import { buyerMe, buyerSale, dropoffPoint } from "../views/buyer";
import { closesAt } from "../views/sales";

const TWELVE_HOURS = 12 * 60 * 60_000;

/** B01. The only buyer endpoint that works before signing in. */
export const buyerSession = new Hono<Env>().post("/session", async (c) => {
  const { state } = c.var;
  const { initData } = await readBody<BuyerSignInInput>(c, ["initData"]);
  // Outside Telegram, "mock:dara" signs in as Dara, and any other buyer in the sample data works too.
  // Real Telegram data is always Dara. The mock has no bot token, so it cannot check the signature.
  const id = /^mock:(\w+)$/.exec(initData)?.[1] ?? (new URLSearchParams(initData).has("hash") ? "dara" : "");
  const buyer = state.buyers.find((one) => one.id === id);
  if (!buyer) throw new Failure("INVALID_TELEGRAM_DATA");
  const session: Session = {
    token: buyer.id,
    expiresAt: isoTime(state.clock.now() + TWELVE_HOURS),
    buyer: buyerMe(buyer),
  };
  return c.json(session);
});

export const buyer = new Hono<Env>()
  // B02
  .get("/me", (c) => c.json(buyerMe(c.var.buyer)))
  .patch("/me", async (c) => {
    const { state, buyer } = c.var;
    const input = await readBody<BuyerMeInput>(c);
    const { phone: sent = buyer.phone, defaultPointId = buyer.defaultPointId, locale = buyer.locale, canMessage = buyer.canMessage } = input;
    const name = input.name === undefined ? buyer.name : String(input.name).trim();
    if (name.length < 1 || name.length > 128) throw new Failure("INVALID_INPUT", { fields: ["name"] });
    // Saved without spaces, so staff always call a number that works.
    const phone = sent === null ? null : String(sent).replace(/\s/g, "");
    if (phone !== null && !/^\+?\d{8,15}$/.test(phone)) throw new Failure("INVALID_INPUT", { fields: ["phone"] });
    if (locale !== "km" && locale !== "en") throw new Failure("INVALID_INPUT", { fields: ["locale"] });
    if (defaultPointId !== null) findPoint(state, defaultPointId);
    Object.assign(buyer, { name, phone, defaultPointId, locale, canMessage: Boolean(canMessage) });
    return c.json(buyerMe(buyer));
  })
  // B03. The one that closes first comes first.
  .get("/sales", (c) => {
    const now = c.var.state.clock.now();
    const open = c.var.state.sales
      .filter((sale) => sale.status === "open" && now < closesAt(sale))
      .sort((a, b) => closesAt(a) - closesAt(b));
    return c.json({ sales: open.map((sale) => buyerSale(c.var, sale)) });
  })
  // B04
  .get("/sales/:number", (c) => {
    const sale = findSale(c.var.state, c.req.param("number"));
    if (sale.status === "draft") throw new Failure("NOT_FOUND");
    return c.json(buyerSale(c.var, sale));
  })
  // B05
  .get("/dropoff-points", (c) => c.json({ points: c.var.state.points.map((point) => dropoffPoint(c.var, point)) }));
