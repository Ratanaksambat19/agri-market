import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { contractShapes } from "./contractShapes.ts";
import { differences } from "./differences.ts";
import { specShapes, type Spec } from "./specShapes.ts";
import { wrongParts } from "./wrongParts.ts";

// Compares this code with the running backend. It changes nothing there.
//   pnpm --filter @agri/api check-backend              compares the types and endpoints with its documentation
//   pnpm --filter @agri/api check-backend --sign-in    also signs in as staff, and reads some real answers
// The password is typed here, never shown, and only sent to the backend.

const args = process.argv.slice(2);
const origin = (args.find((one) => one.startsWith("http")) ?? process.env.API_ORIGIN ?? "https://api.vengteu.dev").replace(/\/+$/, "");
const contract = contractShapes();
let failed = false;

function report(title: string, problems: string[]) {
  if (problems.length > 0) failed = true;
  console.log(`${problems.length > 0 ? "✗" : "✓"} ${title}`);
  // One mistake repeats in every row of a list.
  for (const problem of problems.slice(0, 10)) console.log(`    ${problem}`);
  if (problems.length > 10) console.log(`    and ${problems.length - 10} more`);
}

async function compareDefinition() {
  const answer = await fetch(`${origin}/docs-json`);
  if (!answer.ok) throw new Error(`${origin}/docs-json answered ${answer.status}`);
  const server = specShapes((await answer.json()) as Spec);
  // The browser opens this one itself, with the link from createExport. So there is no function for it.
  const endpoints = server.endpoints.filter((one) => !one.startsWith("GET /staff/exports/"));
  const found = differences({ ...server, endpoints }, contract);
  report(`${Object.keys(contract.types).length} types and ${contract.endpoints.length} endpoints are the same`, found);
}

async function ask(question: string, isSecret = false): Promise<string> {
  let isQuiet = false;
  const output = new Writable({ write: (text, _, done) => (isQuiet || process.stdout.write(text), done()) });
  const line = createInterface({ input: process.stdin, output, terminal: true });
  const answer = line.question(question);
  isQuiet = isSecret;
  const text = await answer;
  line.close();
  if (isSecret) console.log();
  return text;
}

async function readAnswers() {
  const username = await ask("Username: ");
  const password = await ask("Password (not shown): ", true);
  const send = (path: string, init: RequestInit = {}) => fetch(`${origin}/api/v1${path}`, init);
  const signedIn = await send("/staff/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!signedIn.ok) throw new Error(`Signing in answered ${signedIn.status} ${await signedIn.text()}`);
  const session = (await signedIn.json()) as { token: string; expiresAt: string };
  report(`Signed in until ${session.expiresAt}`, wrongParts(contract.types, "SessionDto", session));

  /** Null when it is refused, which is not a mistake: the account may not have the permission. */
  async function get<T>(path: string, type: string): Promise<T | null> {
    const answer = await send(path, { headers: { Authorization: `Bearer ${session.token}` } });
    if (!answer.ok) {
      console.log(`- ${path} answered ${answer.status} ${await answer.text()}`);
      if (answer.status >= 500) failed = true;
      return null;
    }
    const value = (await answer.json()) as T;
    report(path, wrongParts(contract.types, type, value));
    return value;
  }

  const me = await get<{ role: { key: string }; points: { id: string }[]; permissions: object }>("/staff/me", "MeDto");
  if (me) console.log(`    ${me.role.key}, points: ${me.points.map(({ id }) => id).join(", ") || "none"}, permissions: ${Object.keys(me.permissions).join(", ")}`);
  await get("/staff/provinces", "PointDto[]");

  type Items = { items: { hidden: boolean }[] };
  const [all, visible, hidden] = [await get<Items>("/staff/items", "ItemPageDto"), await get<Items>("/staff/items?hidden=false", "ItemPageDto"), await get<Items>("/staff/items?hidden=true", "ItemPageDto")];
  const count = (page: Items | null) => (page ? `${page.items.length} (${page.items.filter((one) => one.hidden).length} hidden)` : "no answer");
  console.log(`    Items without a filter: ${count(all)}, hidden=false: ${count(visible)}, hidden=true: ${count(hidden)}`);

  type Sales = { sales: { number: string; status: string }[] };
  for (const tab of ["in_progress", "completed"]) {
    const page = await get<Sales>(`/staff/sales?tab=${tab}`, "SalePageDto");
    // One of each status, because each can have other answers.
    const some = new Map((page?.sales ?? []).map((sale) => [sale.status, sale.number]));
    for (const [status, number] of some) {
      await get(`/staff/sales/${number}`, "SaleDto");
      if (status === "draft") continue;
      await get(`/staff/sales/${number}/post-preview`, "PostPreviewDto");
      await get(`/staff/sales/${number}/order-totals`, "OrderTotalsDto");
      await get(`/staff/sales/${number}/orders`, "SaleOrderPageDto");
      if (status !== "open") await get(`/staff/sales/${number}/sorting-list`, "SortingListDto");
    }
  }

  type Deliveries = { sales: { saleNumber: string; deliveries: { point: { id: string }; status: string }[] }[] };
  await get("/staff/deliveries?finished=true", "DeliveryPageDto");
  await get("/staff/deliveries?finished=false", "DeliveryPageDto");
  const rows = (await get<Deliveries>("/staff/deliveries", "DeliveryPageDto"))?.sales.flatMap(({ saleNumber, deliveries }) =>
    deliveries.map(({ point, status }) => [status, `/staff/deliveries/${saleNumber}/${point.id}`] as const),
  );
  for (const [status, path] of new Map(rows)) {
    await get(path, "DeliveryDetailDto");
    if (status !== "ready_for_pickup") continue;
    await get(`${path}/orders`, "PickupPageDto");
    await get(`${path}/summary`, "FinishSummaryDto");
  }
}

try {
  console.log(`Checking ${origin}`);
  await compareDefinition();
  if (args.includes("--sign-in")) await readAnswers();
} catch (error) {
  failed = true;
  console.error(`✗ ${error instanceof Error ? [error.message, error.cause].filter(Boolean).join(": ") : String(error)}`);
}
process.exitCode = failed ? 1 : 0;
