import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LIVE } from "@/queries/live";
import { ordersQuery } from "@/queries/orders";
import { openSalesQuery } from "@/queries/sales";
import { pointsQuery } from "@/queries/session";

// Example numbers: Next.js loads the code for a kind of screen once, for every number.
const routes = ["/sales", "/sales/0", "/basket", "/orders", "/orders/0", "/orders/0/pickup", "/profile"];

/** Loads the other screens and their data early, so a screen is complete when it slides in. */
export function usePreload(signedIn: boolean): void {
  const router = useRouter();
  const client = useQueryClient();
  useEffect(() => {
    routes.forEach((route) => router.prefetch(route));
  }, [router]);
  useEffect(() => {
    if (!signedIn) return;
    void client.prefetchQuery({ ...openSalesQuery, staleTime: LIVE });
    void client.prefetchInfiniteQuery({ ...ordersQuery, staleTime: LIVE });
    void client.prefetchQuery(pointsQuery);
  }, [client, signedIn]);
}
