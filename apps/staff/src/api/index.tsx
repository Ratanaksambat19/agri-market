"use client";

import { QueryClient } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { ApiError, createClient, staffApi, type ClientOptions, type StaffApi } from "@agri/api";
import { getLocale, setServerTime } from "@agri/shared";
import { endSession, getToken, useSession } from "@/auth";
import { keys } from "@/queries/keys";

/** A refused request gives the same answer the second time. A lost connection or a broken server may not. */
const isRefused = (error: Error) => error instanceof ApiError && error.status >= 400 && error.status < 500;

/**
 * The same API, but an answer that no longer matters never arrives: no data, and no error either.
 * What waits for it belongs to screens that are gone. If it went on, it could still open a file or show a message.
 */
function onlyWhile<Api extends object>(matters: (error?: unknown) => boolean, api: Api): Api {
  type Call = (...args: unknown[]) => Promise<unknown>;
  const guard = (call: Call): Call => (...args) =>
    new Promise((resolve, reject) => {
      call(...args).then(
        (data) => matters() && resolve(data),
        (error: unknown) => matters(error) && reject(error),
      );
    });
  return Object.fromEntries(Object.entries(api).map(([name, call]) => [name, guard(call as Call)])) as Api;
}

/**
 * The API and the saved answers for one visit, so the next person never gets anything of the last one.
 * A late answer to the last person must not touch the new visit either. It can be a 401, or a file with orders.
 */
export function connect(): { api: StaffApi; queryClient: QueryClient } {
  const { visit } = useSession.getState();
  const isCurrent = () => useSession.getState().visit === visit;
  /** The 401 that ended this visit. It is not late, so whoever asked still gets it. */
  let ending: unknown;

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: (count, error) => !isRefused(error) && count < 2 } },
  });

  const options: ClientOptions = {
    getToken: () => (isCurrent() ? getToken() : null),
    getLocale,
    onSignedOut: (error) => {
      if (!isCurrent()) return;
      ending = error;
      endSession();
    },
    // The person's access may have changed (rule P7). Many answers at once need only one new grant.
    onForbidden: () => {
      if (isCurrent()) void queryClient.refetchQueries({ queryKey: keys.me }, { cancelRefetch: false });
    },
    onServerTime: setServerTime,
  };

  return {
    queryClient,
    api: onlyWhile((error) => isCurrent() || (error !== undefined && error === ending), {
      ...staffApi(createClient(options)),
      // A 401 here means a wrong password. Nobody is signed in, so there is no visit to end, and the form must stay.
      signIn: staffApi(createClient({ ...options, onSignedOut: () => {} })).signIn,
      // A 403 on the grant itself must not ask for the grant again, or it never stops.
      getMe: staffApi(createClient({ ...options, onForbidden: () => {} })).getMe,
    }),
  };
}

export const ApiContext = createContext<StaffApi | null>(null);

/** Only for the hooks in src/queries. Screens use those hooks. */
export function useApi(): StaffApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi needs Providers");
  return api;
}
