import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiError, type BuyerSale } from "@agri/api";
import { useAccess } from "@/access";
import { LIVE } from "./live";
import { api } from "./session";

const saleKey = (number: string) => ["sales", number];

/**
 * A sale that was opened before has a copy of its own. Without this, opening it again from the list would first
 * show the kg left and the closing time of the last visit, though the list already has newer ones.
 */
function updateCopies(client: QueryClient, sales: BuyerSale[]): BuyerSale[] {
  for (const sale of sales) client.setQueryData<BuyerSale>(saleKey(sale.number), (copy) => copy && sale);
  return sales;
}

/** The newest copy of a sale on this phone. It can come from any query in this file, because all of them hold sales. */
function newestCopy(client: QueryClient, number: string): BuyerSale | undefined {
  return client
    .getQueryCache()
    .findAll({ queryKey: ["sales"] })
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
    .flatMap(({ state }) => (state.data ?? []) as BuyerSale | BuyerSale[])
    .find((sale) => sale.number === number);
}

export const openSalesQuery = queryOptions({
  queryKey: ["sales"],
  queryFn: async ({ client, signal }) => updateCopies(client, await api.getSales({ signal })),
});

/** B03 */
export function useOpenSales() {
  const { can } = useAccess();
  return useQuery({ ...openSalesQuery, refetchInterval: LIVE, enabled: can("sales.view") });
}

/**
 * B04. Shows the sale from the list at once, while the newest version loads. If loading fails, that copy goes away
 * and there is an error. `isPlaceholderData` is true until the first answer.
 */
export function useSale(number: string) {
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery<BuyerSale>({
    queryKey: saleKey(number),
    queryFn: ({ signal }) => api.getSale(number, { signal }),
    placeholderData: () => newestCopy(client, number),
    refetchInterval: LIVE,
    enabled: can("sales.view"),
  });
}

/** The basket stays on the phone, so it can hold a sale that the server no longer has. */
async function getSaleIfExists(number: string, signal: AbortSignal): Promise<BuyerSale[]> {
  try {
    return [await api.getSale(number, { signal })];
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") return [];
    throw error;
  }
}

/**
 * Several sales at once, for the basket, in the order of `numbers`. Loading until all have loaded, and an error if
 * any fails. A closed sale is there, with `isOpen: false`. One that does not exist is left out: as an error it would
 * hide the whole basket for ever, and nobody could take it out.
 */
export function useSalesByNumber(numbers: string[]) {
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery<BuyerSale[]>({
    queryKey: ["sales", "several", numbers],
    queryFn: async ({ signal }) =>
      updateCopies(client, (await Promise.all(numbers.map((number) => getSaleIfExists(number, signal)))).flat()),
    // Taking a sale out of the basket changes the key. The rest must not disappear while it loads.
    placeholderData: () => {
      const sales = numbers.flatMap((number) => newestCopy(client, number) ?? []);
      return sales.length === numbers.length ? sales : undefined;
    },
    refetchInterval: numbers.length > 0 && LIVE,
    enabled: can("sales.view"),
  });
}
