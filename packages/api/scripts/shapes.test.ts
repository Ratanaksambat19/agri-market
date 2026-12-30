import { describe, expect, it } from "vitest";
import { contractShapes } from "./contractShapes";
import { differences } from "./differences";
import { specShapes, type Spec } from "./specShapes";
import { wrongParts } from "./wrongParts";

const code = contractShapes();

describe("contractShapes", () => {
  it("reads every kind of field", () => {
    expect(code.types.SaleItemInputDto).toEqual(["itemId: string", "offeredKg: number", "pricePerKg?: number"]);
    expect(code.types.PickupDto).toContain("method: CASH | KHQR | null");
    expect(code.types.PickupPageDto).toEqual(["nextCursor: number | null", "orders: PickupDto[]"]);
    expect(code.types.CreateExportDto).toContain("pointId?: string");
    expect(code.types.MeDto).toContain("permissions: object");
    expect(code.types.UpdateBuyerDto).toContain("canMessage?: boolean");
  });

  it("finds every endpoint function", () => {
    // 28 for staff and 10 for buyers.
    expect(code.endpoints).toHaveLength(38);
    expect(code.endpoints).toContain("GET /staff/provinces: PointDto[]");
    expect(code.endpoints).toContain("DELETE /staff/sales/:number: nothing");
  });
});

const spec: Spec = {
  paths: {
    "/api/v1/staff/items/{id}": {
      patch: { responses: { 200: { content: { "application/json": { schema: { $ref: "#/components/schemas/ItemDto" } } } } } },
      delete: { responses: { 204: {} } },
    },
  },
  components: {
    schemas: {
      ItemDto: {
        required: ["id", "point"],
        properties: {
          id: { type: "string" },
          point: { nullable: true, allOf: [{ $ref: "#/components/schemas/ProvinceDto" }] },
          status: { type: "string", enum: ["open", "draft"] },
          rows: { type: "array", items: { type: "integer" } },
        },
      },
    },
  },
};

it("specShapes writes the definition in the same way", () => {
  expect(specShapes(spec)).toEqual({
    types: { ItemDto: ["id: string", "point: ProvinceDto | null", "rows?: number[]", "status?: draft | open"] },
    endpoints: ["DELETE /staff/items/:id: nothing", "PATCH /staff/items/:id: ItemDto"],
  });
});

it("differences names what each side has alone, and lets one type stand for two", () => {
  const server = { types: { A: ["one: string", "place: ProvinceDto"] }, endpoints: ["GET /new: A"] };
  const ours = { types: { A: ["one: string | null", "place: PointDto"] }, endpoints: [], sameAs: { ProvinceDto: "PointDto" } };
  expect(differences(server, ours)).toEqual(["- GET /new: A", "- A.one: string", "+ A.one: string | null"]);
  expect(differences(code, code)).toEqual([]);
});

it("wrongParts finds every mistake in an answer", () => {
  const point = { id: "sen_sok", name: "Sen Sok" };
  expect(wrongParts(code.types, "PointDto[]", [point])).toEqual([]);
  expect(wrongParts(code.types, "PointDto[]", [{ id: 1, more: true }])).toEqual([
    "answer[0].more: this app does not know it",
    "answer[0].id: number, but it should be string",
    "answer[0].name: missing",
  ]);
  expect(wrongParts(code.types, "BuyerDto", { name: "Dara", username: null, phone: null, defaultPointId: null, locale: "fr", canMessage: null })).toEqual([
    "answer.canMessage: null, but it should be boolean",
    "answer.locale: fr is not one of en | km",
  ]);
});
