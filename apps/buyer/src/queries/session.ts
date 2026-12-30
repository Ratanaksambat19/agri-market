import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { ApiError, buyerApi, createClient, type BuyerApi, type BuyerMe, type BuyerMeInput } from "@agri/api";
import { setServerTime } from "@agri/shared";
import { useAccess, useActionMutation } from "@/access";
import { getLocale } from "@/lib/i18n";
import { getInitData } from "@/lib/telegram";

// The buyer's session (SRS 3.2), and the API that every hook in this folder calls.

type SessionState =
  | { status: "loading" | "signed-out"; buyer: null }
  | { status: "signed-in"; buyer: BuyerMe };

const signedOut: SessionState = { status: "signed-out", buyer: null };
const useSessionState = create<SessionState>(() => signedOut);

/** In memory only, so the app asks for a new one each time it opens. */
let token: string | null = null;
/** The start on its way. Requests that fail together share it. */
let starting: Promise<BuyerMe> | null = null;

const { startSession: postSession, ...signedInCalls } = buyerApi(
  createClient({
    getToken: () => token,
    getLocale,
    onServerTime: setServerTime,
    // withSession, below, asks for a new session. Doing it here too would loop when the session itself is refused.
    onSignedOut: () => {},
    // A buyer has no permissions to load again. The screen shows the error.
    onForbidden: () => {},
  }),
);

/** Outside Telegram there is nothing to send. With the demo, the mock API then knows a sample buyer. */
const initData = () => getInitData() ?? (process.env.NEXT_PUBLIC_DEMO === "true" ? "mock:dara" : "");

async function askForSession(): Promise<BuyerMe> {
  const { status } = useSessionState.getState();
  // A new token for somebody who is signed in must not take their screen away.
  if (status !== "signed-in") useSessionState.setState({ status: "loading", buyer: null });
  try {
    const data = initData();
    // The server would refuse this too, but as invalid input, which the buyer reads as a bad connection.
    if (!data) throw new ApiError(401, "INVALID_TELEGRAM_DATA");
    const session = await postSession({ initData: data });
    token = session.token;
    useSessionState.setState({ status: "signed-in", buyer: session.buyer });
    return session.buyer;
  } catch (error) {
    // Without an answer, a signed-in buyer keeps their screen, and the next request tries again.
    const refused = error instanceof ApiError && error.status === 401;
    if (refused || status !== "signed-in") {
      token = null;
      useSessionState.setState(signedOut);
    }
    throw error;
  }
}

export function startSession(): Promise<BuyerMe> {
  starting ??= askForSession().finally(() => {
    starting = null;
  });
  return starting;
}

/** After a 401, gets a new session and asks once more. A second 401 is an error like any other. */
function withSession<Args extends unknown[], Data>(call: (...args: Args) => Promise<Data>) {
  return async (...args: Args): Promise<Data> => {
    const used = token;
    try {
      return await call(...args);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error;
      // Another request may have got a new session already.
      if (token === used) await startSession();
      return call(...args);
    }
  };
}

/** Every buyer endpoint, except starting a session. */
export const api = Object.fromEntries(
  Object.entries(signedInCalls).map(([name, call]) => [name, withSession(call as (...args: unknown[]) => Promise<unknown>)]),
) as Omit<BuyerApi, "startSession">;

export const useSession = () => useSessionState();

/** B01 */
export const useStartSession = () => useActionMutation("session.start", {}, { mutationFn: () => startSession() });

/** The last call to /buyer/me, finished or not. */
let last: Promise<unknown> = Promise.resolve();
/** False after a save that failed. Without an answer, the server may still have it. */
let isKnown = true;

/**
 * Calls to /buyer/me go one after another. So after two quick saves, or a change of language during one,
 * an older answer never replaces a newer one. The session's copy is the newest that the server gave.
 */
function inTurn(call: () => Promise<BuyerMe>): Promise<BuyerMe> {
  const answer = last.then(call).then((buyer) => {
    isKnown = true;
    // Another request may have found out in the meantime that nobody is signed in.
    if (useSessionState.getState().status === "signed-in") useSessionState.setState({ status: "signed-in", buyer });
    return buyer;
  });
  last = answer.catch(() => {});
  return answer;
}

/** Leaving a field without changing it sends nothing. */
const saveBuyer = (input: BuyerMeInput) =>
  inTurn(async () => {
    const { buyer } = useSessionState.getState();
    const fields = Object.keys(input) as (keyof BuyerMeInput)[];
    if (buyer && isKnown && fields.every((field) => input[field] === buyer[field])) return buyer;
    isKnown = false;
    return api.updateMe(input);
  });

/** B02. The session came with the buyer, so there is something to show at once, also when loading fails. */
export function useBuyer() {
  const { can } = useAccess();
  const { buyer } = useSession();
  return useQuery({
    queryKey: ["buyer"],
    queryFn: () => inTurn(() => api.getMe()),
    initialData: buyer ?? undefined,
    // Ask once, because the session can be hours old. After that only a save changes it, so it never changes
    // under somebody who is typing.
    staleTime: ({ state }) => (state.dataUpdateCount === 0 ? 0 : Infinity),
    enabled: can("profile.edit"),
  });
}

/**
 * B02. Call it when the buyer leaves a field, with only that field, and only when the text is valid.
 * Nothing changes in useBuyer until the server has saved it, so after an error the old value is still there.
 * Give each field its own useSaveBuyer(). It shows only the error of its last save.
 */
export function useSaveBuyer() {
  const client = useQueryClient();
  return useActionMutation("profile.edit", {}, {
    mutationFn: saveBuyer,
    onSuccess: (buyer) => {
      client.setQueryData(["buyer"], buyer);
    },
    // The server may have saved it, only without an answer.
    onError: () => void client.invalidateQueries({ queryKey: ["buyer"] }),
  });
}

export const pointsQuery = queryOptions({
  queryKey: ["dropoff-points"],
  queryFn: async ({ signal }) => (await api.getDropoffPoints({ signal })).points,
  staleTime: Infinity,
});

/** B05 */
export function useDropoffPoints() {
  const { can } = useAccess();
  return useQuery({ ...pointsQuery, enabled: can("points.view") });
}
