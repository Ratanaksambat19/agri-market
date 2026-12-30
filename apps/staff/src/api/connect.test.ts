import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getToken, signIn, signOut, useSession } from "@/auth";
import { now } from "@agri/shared";
import { keys } from "@/queries/keys";
import { connect } from ".";

// What the browser tests cannot see: the clock, and answers that arrive after the person has left.

const answers = vi.fn<(url: string, init: { headers: Record<string, string> }) => Promise<Response>>();
const json = (status: number, body: unknown, headers = {}) => new Response(JSON.stringify(body), { status, headers });

/** The next answer waits until the test gives it. */
function hold() {
  let answer: (response: Response) => void = () => {};
  answers.mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)));
  return (response: Response) => answer(response);
}

/** Everything that comes out of a promise, also later. */
function watch(promise: Promise<unknown>) {
  const seen: unknown[] = [];
  void promise.then((data) => seen.push(data), (error) => seen.push(error));
  return seen;
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

function nextPerson() {
  signOut();
  signIn("distributor");
}

beforeEach(() => {
  vi.stubGlobal("fetch", answers);
  signIn("viewer");
});
afterEach(() => vi.unstubAllGlobals());

it("follows the server's clock", async () => {
  answers.mockResolvedValueOnce(json(200, [], { "X-Server-Time": "2030-01-01T00:00:00Z" }));
  await connect().api.getItems();
  expect(Math.abs(now() - Date.parse("2030-01-01T00:00:00Z"))).toBeLessThan(1000);
});

it("signs out after a 401", async () => {
  answers.mockResolvedValueOnce(json(401, { code: "NOT_SIGNED_IN" }));
  await expect(connect().api.getItems()).rejects.toMatchObject({ status: 401 });
  expect(useSession.getState()).toMatchObject({ signedIn: false, comeBack: true });
});

it("stays on the sign-in page after a wrong password", async () => {
  signOut();
  const { visit } = useSession.getState();
  answers.mockResolvedValueOnce(json(401, { code: "NOT_SIGNED_IN" }));
  await expect(connect().api.signIn({ username: "vichea", password: "no" })).rejects.toMatchObject({ status: 401 });
  // A new visit would draw the form again, without what the person typed.
  expect(useSession.getState().visit).toBe(visit);
});

it("keeps the next person signed in when a 401 for the last one comes late", async () => {
  const answer = hold();
  const late = watch(connect().api.getItems());
  await settle(); // The request goes out.
  nextPerson();
  answer(json(401, { code: "NOT_SIGNED_IN" }));
  await settle();
  expect(late).toEqual([]);
  expect(useSession.getState().signedIn).toBe(true);
  expect(await getToken()).toBe("distributor");
});

it("never sends a request of the last person with the token of the next one", async () => {
  const last = connect().api;
  nextPerson();
  answers.mockResolvedValueOnce(json(401, { code: "NOT_SIGNED_IN" }));
  const late = watch(last.getItems());
  await settle();
  expect(late).toEqual([]);
  expect(answers.mock.lastCall?.[1].headers).not.toHaveProperty("Authorization");
  expect(useSession.getState().signedIn).toBe(true);
});

// Otherwise a file with orders is downloaded, or a message is shown, on the phone of the next person.
it.each([
  ["a success", () => json(200, { url: "/orders.xlsx", expiresAt: "2026-12-28T08:00:00Z" })],
  ["a refusal", () => json(409, { code: "INVALID_STATUS" })],
  ["a broken server", () => json(502, "")],
])("gives nobody %s that comes after the person has left", async (_, response) => {
  for (const leave of [signOut, nextPerson]) {
    signIn("distributor");
    const answer = hold();
    const late = watch(connect().api.createExport("SO-0031", { type: "ORDERS", format: "XLSX" }));
    await settle();
    leave();
    answer(response());
    await settle();
    expect(late).toEqual([]);
  }
});

it("still gives every answer during the visit", async () => {
  const { api } = connect();
  answers.mockResolvedValueOnce(json(200, { items: [], nextCursor: null }));
  await expect(api.getItems()).resolves.toEqual({ items: [], nextCursor: null });
  answers.mockResolvedValueOnce(json(409, { code: "INVALID_STATUS" }));
  await expect(api.createExport("SO-0031", { type: "ORDERS", format: "XLSX" })).rejects.toMatchObject({ code: "INVALID_STATUS" });
});

it("does not ask for the access of someone who has left", async () => {
  const { api, queryClient } = connect();
  answers.mockResolvedValueOnce(json(200, {}));
  await queryClient.fetchQuery({ queryKey: keys.me, queryFn: () => api.getMe() });
  const answer = hold();
  watch(api.getItems());
  await settle();
  nextPerson();
  const before = answers.mock.calls.length;
  answer(json(403, { code: "FORBIDDEN" }));
  await settle();
  expect(answers.mock.calls.length).toBe(before);
});
