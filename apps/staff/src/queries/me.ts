import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/api";
import { keys } from "./keys";

/** GET /staff/me. AppShell loads it before any screen, so `data` is always there inside a screen. */
export function useMe() {
  const api = useApi();
  return useQuery({ queryKey: keys.me, queryFn: ({ signal }) => api.getMe({ signal }), staleTime: 60_000 });
}
