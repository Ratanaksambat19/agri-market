import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BuyerSale } from "@agri/api";
import { useAccess } from "@/access";
import { LIVE } from "./live";
import { api } from "./session";

export const openSalesQuery = queryOptions({ queryKey: ["sales"], queryFn: api.getSales });

/** B03 */
export function useOpenSales() {
  const { can } = useAccess();
  return useQuery({ ...openSalesQuery, refetchInterval: LIVE, enabled: can("sales.view") });
}

/** B04. Shows the sale from the list at once, while the newest version loads. */
export function useSale(number: string) {
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery<BuyerSale>({
    queryKey: ["sales", number],
    queryFn: ({ signal }) => api.getSale(number, { signal }),
    placeholderData: () => client.getQueryData(openSalesQuery.queryKey)?.find((sale) => sale.number === number),
    refetchInterval: LIVE,
    enabled: can("sales.view"),
  });
}

/** Several sales at once, for the basket. Loading until all have loaded, and an error if any fails. */
export function useSalesByNumber(numbers: string[]) {
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery<BuyerSale[]>({
    queryKey: ["sales", "several", ...numbers],
    queryFn: ({ signal }) => Promise.all(numbers.map((number) => api.getSale(number, { signal }))),
    // Taking a sale out of the basket changes the key. The rest must not disappear while it loads.
    placeholderData: (previous) => {
      const known = [...(client.getQueryData(openSalesQuery.queryKey) ?? []), ...(previous ?? [])];
      const sales = numbers.flatMap((number) => known.find((sale) => sale.number === number) ?? []);
      return sales.length === numbers.length ? sales : undefined;
    },
    refetchInterval: LIVE,
    enabled: can("sales.view") && numbers.length > 0,
  });
}
