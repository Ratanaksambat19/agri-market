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
 * The API and the saved answers for one visit, so the next person never gets anything of the last one.
 * A late answer to the last person must not touch the new visit either: it can still be a 401.
 */
export function connect(): { api: StaffApi; queryClient: QueryClient } {
  const { visit } = useSession.getState();
  const isCurrent = () => useSession.getState().visit === visit;

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: (count, error) => !isRefused(error) && count < 2 } },
  });

  const options: ClientOptions = {
    getToken: () => (isCurrent() ? getToken() : null),
    getLocale,
    onSignedOut: () => {
      if (isCurrent()) endSession();
    },
    // The person's access may have changed (rule P7). Many answers at once need only one new grant.
    onForbidden: () => void queryClient.refetchQueries({ queryKey: keys.me }, { cancelRefetch: false }),
    onServerTime: setServerTime,
  };

  return {
    queryClient,
    api: {
      ...staffApi(createClient(options)),
      // A 403 on the grant itself must not ask for the grant again, or it never stops.
      getMe: staffApi(createClient({ ...options, onForbidden: () => {} })).getMe,
    },
  };
}

export const ApiContext = createContext<StaffApi | null>(null);

/** Only for the hooks in src/queries. Screens use those hooks. */
export function useApi(): StaffApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi needs Providers");
  return api;
}
