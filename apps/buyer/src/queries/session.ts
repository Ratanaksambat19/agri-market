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

/** B02 */
export function useBuyer() {
  const { can } = useAccess();
  const { buyer } = useSession();
  return useQuery({
    queryKey: ["buyer"],
    queryFn: api.getMe,
    // The session came with the buyer, so show that at once.
    placeholderData: buyer ?? undefined,
    staleTime: Infinity,
    enabled: can("profile.edit"),
  });
}

/** B02 */
export function useSaveBuyer() {
  const client = useQueryClient();
  return useActionMutation("profile.edit", {}, {
    mutationFn: (input: BuyerMeInput) => api.updateMe(input),
    onSuccess: (buyer) => {
      client.setQueryData(["buyer"], buyer);
      useSessionState.setState({ status: "signed-in", buyer });
    },
  });
}

export const pointsQuery = queryOptions({
  queryKey: ["dropoff-points"],
  queryFn: api.getDropoffPoints,
  staleTime: Infinity,
});

/** B05 */
export function useDropoffPoints() {
  const { can } = useAccess();
  return useQuery({ ...pointsQuery, enabled: can("points.view") });
}
