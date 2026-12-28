import { describe, expect, it } from "vitest";
import { createState } from "./fixtures";
import { addMessage, findDelivery, findOrder, findSale, move } from "./state";

const state = () => createState("day2");
const refused = expect.objectContaining({ status: 409, code: "INVALID_STATUS" });

describe("move", () => {
  it("follows the SRS one step at a time", () => {
    const delivery = findDelivery(state(), "SO-0031", "sen_sok");
    expect(() => move("delivery", delivery, "ready_for_pickup")).toThrow(refused);
    for (const step of ["packing", "on_the_way", "arrived", "ready_for_pickup", "finished"] as const) {
      move("delivery", delivery, step);
      expect(delivery.status).toBe(step);
    }
    expect(() => move("delivery", delivery, "waiting_goods")).toThrow(refused);
  });

  it("never goes back", () => {
    const sale = findSale(state(), "SO-0033");
    expect(() => move("sale", sale, "closed")).toThrow(refused);
    move("sale", sale, "open");
    expect(() => move("sale", sale, "draft")).toThrow(refused);

    const [waiting, ready] = findOrder(state(), "0147").parts;
    expect(() => move("part", waiting, "paid")).toThrow(refused);
    move("part", ready, "paid");
    expect(() => move("part", ready, "not_collected")).toThrow(refused);
  });
});

it("a bot message is added once, and fails for a buyer who blocked the bot", () => {
  const current = state();
  const before = current.messages.length;
  const message = { key: "ready:op_0136_0031", type: "ready", buyerId: "mealea", orderNumber: "0136" } as const;
  addMessage(current, message);
  addMessage(current, message);
  expect(current.messages.slice(before)).toMatchObject([{ ...message, failed: true }]);
});
