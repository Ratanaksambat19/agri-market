import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { usePrefetchData } from "@/lib/api/hooks";

// Example numbers: Next.js loads the code for a kind of screen once, for every number.
const routes = ["/sales", "/sales/0", "/basket", "/orders", "/orders/0", "/orders/0/pay", "/orders/0/pickup", "/profile"];

/** Loads the other screens and their data early, so a screen is complete when it slides in. */
export function usePreload(signedIn: boolean): void {
  const router = useRouter();
  const prefetchData = usePrefetchData();
  useEffect(() => {
    routes.forEach((route) => router.prefetch(route));
    prefetchData(signedIn);
  }, [router, prefetchData, signedIn]);
}
