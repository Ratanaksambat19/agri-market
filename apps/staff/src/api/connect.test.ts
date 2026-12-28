import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getToken, signIn, signOut, useSession } from "@/auth";
import { now } from "@agri/shared";
import { connect } from ".";

// What the browser tests cannot see: the clock, and answers that arrive after the person has left.

const answers = vi.fn<(url: string, init: { headers: Record<string, string> }) => Promise<Response>>();
const json = (status: number, body: unknown, headers = {}) => new Response(JSON.stringify(body), { status, headers });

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

it("keeps the next person signed in when a 401 for the last one comes late", async () => {
  let answer: (response: Response) => void = () => {};
  answers.mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)));
  const late = connect().api.getItems();
  signOut();
  signIn("distributor");
  answer(json(401, { code: "NOT_SIGNED_IN" }));
  await expect(late).rejects.toMatchObject({ status: 401 });
  expect(useSession.getState().signedIn).toBe(true);
  expect(await getToken()).toBe("distributor");
});

it("never sends a request of the last person with the token of the next one", async () => {
  const last = connect().api;
  signOut();
  signIn("distributor");
  answers.mockResolvedValueOnce(json(401, { code: "NOT_SIGNED_IN" }));
  await expect(last.getItems()).rejects.toMatchObject({ status: 401 });
  expect(answers.mock.lastCall?.[1].headers).not.toHaveProperty("Authorization");
  expect(useSession.getState().signedIn).toBe(true);
});
