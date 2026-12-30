import { newKey, type BuyerApi, type StaffApi } from "@agri/api";
import ts from "typescript";
import { expect, it } from "vitest";
import type { Scenario } from "./fixtures";
import { as, load, withMockServer } from "./testing";

// Calls every function of the API client against the real server. Then TypeScript checks each answer as if it was
// written in the code. So a missing field, an extra field or a wrong status fails, and there is no second list of types.

withMockServer();

type Calls<Api> = { [Name in keyof Api]: [scenario: Scenario, call: () => Promise<unknown>] };

const SO31 = ["SO-0031", "sen_sok"] as const;
const { staff } = as("distributor-sen-sok");
const { buyer } = as("dara");
const DRAFT = { name: "បន្លែ", provinceId: "kandal", sellingDate: "2026-12-28", closingTime: "15:00", items: [{ itemId: "it_1", offeredKg: 1 }] };

const STAFF: Calls<StaffApi> = {
  signIn: ["day1", () => staff.signIn({ username: "vichea", password: "mock" })],
  getMe: ["day1", () => staff.getMe()],
  getItems: ["day1", () => staff.getItems()],
  createItem: ["day1", () => staff.createItem({ nameKm: "ខ្ទឹម", pricePerKg: 5_000, usualKg: 20 })],
  updateItem: ["day1", () => staff.updateItem("it_1", { pricePerKg: 3_200, hidden: true })],
  uploadPhoto: ["day1", () => staff.uploadPhoto(new Blob(["photo"], { type: "image/jpeg" }))],
  getSales: ["day1", () => staff.getSales({ tab: "in_progress" })],
  getSale: ["day1", () => staff.getSale("SO-0031")],
  createDraft: ["day1", () => staff.createDraft(DRAFT)],
  updateDraft: ["day1", () => staff.updateDraft("SO-0033", { closingTime: "15:00" })],
  deleteDraft: ["day1", () => staff.deleteDraft("SO-0033")],
  publishSale: ["day1", () => staff.publishSale("SO-0033", { version: 1 })],
  setClosingTime: ["day1", () => staff.setClosingTime("SO-0031", { closingTime: "16:00" })],
  getProvinces: ["day1", () => staff.getProvinces()],
  getPostPreview: ["day1", () => staff.getPostPreview("SO-0031")],
  getOrderTotals: ["day1", () => staff.getOrderTotals("SO-0031")],
  getSaleOrders: ["day1", () => staff.getSaleOrders("SO-0031")],
  getSortingList: ["day1-closed", () => staff.getSortingList("SO-0031", { pointId: "sen_sok" })],
  createExport: ["day1", () => staff.createExport("SO-0031", { type: "ORDERS", format: "PDF" })],
  getDeliveries: ["day2", () => staff.getDeliveries()],
  getDelivery: ["day2-pickup", () => staff.getDelivery(...SO31)],
  arrive: ["day2", () => staff.arrive(...SO31, { receivedPacks: 121 })],
  getPickupList: ["day2-pickup", () => staff.getPickupList(...SO31)],
  scan: ["day2", () => staff.scan("sen_sok", { token: "mock-pickup-0147" })],
  getHandover: ["day2", () => staff.getHandover("sen_sok", "0147")],
  handover: [
    "day2-pickup",
    // Everything that is ready, because paying for less can be refused with AMOUNT_CHANGED (SRS 8.5).
    () => staff.handover("sen_sok", "0147", { method: "CASH", partIds: ["op_0147_0031", "op_0147_0032"], expectedAmount: 22_300 }, newKey()),
  ],
  getPickupSummary: ["day2-finish", () => staff.getPickupSummary(...SO31)],
  finishPickup: ["day2-finish", () => staff.finishPickup(...SO31)],
};

const BUYER: Calls<BuyerApi> = {
  startSession: ["day1", () => buyer.startSession({ initData: "mock:dara" })],
  getMe: ["day1", () => buyer.getMe()],
  updateMe: ["day1", () => buyer.updateMe({ locale: "en" })],
  getSales: ["day1", () => buyer.getSales()],
  getSale: ["day1", () => buyer.getSale("SO-0031")],
  getDropoffPoints: ["day1", () => buyer.getDropoffPoints()],
  placeOrder: [
    "day1",
    () =>
      buyer.placeOrder(
        { dropoffPointId: "sen_sok", phone: "+85512345678", sales: [{ saleNumber: "SO-0031", items: [{ saleItemId: "si_1", kg: 2 }] }] },
        newKey(),
      ),
  ],
  getOrders: ["day2", () => buyer.getOrders()],
  getOrder: ["day2", () => buyer.getOrder("0147")],
  getPickupCode: ["day2", () => buyer.getPickupCode("0147")],
};

/** An empty list has the right type but proves nothing. Only these may be empty here. */
const MAY_BE_EMPTY = ["laterParts"];
/** Nobody has ordered yet, so there are no drop-off points. getSale checks that list. */
const WITHOUT_ORDERS = ["createDraft", "updateDraft", "publishSale"];

function emptyLists(value: unknown, mayBeEmpty: string[], path = "answer"): string[] {
  if (typeof value !== "object" || value === null) return [];
  if (Array.isArray(value) && value.length === 0) return [path];
  return Object.entries(value).flatMap(([key, entry]) =>
    mayBeEmpty.includes(key) ? [] : emptyLists(entry, mayBeEmpty, `${path}.${key}`),
  );
}

/** What TypeScript says about this code, as if it was a file in this folder. */
function compile(code: string): string[] {
  const file = `${import.meta.dirname}/answers.ts`;
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
  };
  const host = ts.createCompilerHost(options);
  const { getSourceFile, fileExists } = host;
  host.fileExists = (name) => name === file || fileExists(name);
  host.getSourceFile = (name, ...rest) =>
    name === file ? ts.createSourceFile(name, code, ts.ScriptTarget.ES2022) : getSourceFile(name, ...rest);
  const program = ts.createProgram([file], options, host);
  return ts.getPreEmitDiagnostics(program).map(({ messageText }) => ts.flattenDiagnosticMessageText(messageText, " "));
}

const HEAD = `import type { BuyerApi, StaffApi } from "@agri/api";
type Answer<F extends (...args: never[]) => unknown> = Awaited<ReturnType<F>>;
`;

it("every client function gets an answer of the contract's type", { timeout: 60_000 }, async () => {
  let code = HEAD;
  for (const [api, calls] of Object.entries({ StaffApi: STAFF, BuyerApi: BUYER })) {
    for (const [name, [scenario, call]] of Object.entries(calls)) {
      await load(scenario);
      const answer = await call();
      expect(emptyLists(answer, WITHOUT_ORDERS.includes(name) ? [...MAY_BE_EMPTY, "points"] : MAY_BE_EMPTY), name).toEqual([]);
      code += `export const ${api}_${name}: Answer<${api}["${name}"]> = ${JSON.stringify(answer)};\n`;
    }
  }
  expect(compile(code)).toEqual([]);
});

it("the check above finds a wrong answer", { timeout: 60_000 }, () => {
  const answers = {
    missing: `{ status: "arrived", expectedPacks: 1, receivedPacks: 1 }`,
    extra: `{ status: "arrived", expectedPacks: 1, receivedPacks: 1, buyersNotified: 1, more: 1 }`,
    value: `{ status: "ready", expectedPacks: 1, receivedPacks: 1, buyersNotified: 1 }`,
  };
  const code = Object.entries(answers).map(([name, answer]) => `export const ${name}: Answer<StaffApi["arrive"]> = ${answer};`);
  expect(compile(HEAD + code.join("\n"))).toHaveLength(3);
});
