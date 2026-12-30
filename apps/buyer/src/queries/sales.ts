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

/**
 * What a query shows until its first answer: the newest copy of each sale on this phone, or nothing if one is missing.
 * The copies can come from any query in this file, because all of them hold sales. They are real data, not a
 * placeholder. React Query takes a placeholder away when loading fails, and on a weak signal the screen would lose
 * what the buyer was looking at.
 */
function fromCopies(client: QueryClient, numbers: string[]) {
  const newestFirst = client
    .getQueryCache()
    .findAll({ queryKey: ["sales"] })
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
    .flatMap(({ state }) =>
      [(state.data ?? []) as BuyerSale | BuyerSale[]].flat().map((sale) => ({ sale, updatedAt: state.dataUpdatedAt })),
    );
  const copies = numbers.flatMap((number) => newestFirst.find(({ sale }) => sale.number === number) ?? []);
  if (copies.length < numbers.length) return undefined;
  // As old as the oldest, so the newest version is asked for at once.
  const oldest = copies.length > 0 ? Math.min(...copies.map(({ updatedAt }) => updatedAt)) : 0;
  return { sales: copies.map(({ sale }) => sale), updatedAt: oldest };
}

export const openSalesQuery = queryOptions({
  queryKey: ["sales"],
  queryFn: async ({ client, signal }) => updateCopies(client, (await api.getSales({ signal })).sales),
});

/** B03 */
export function useOpenSales() {
  const { can } = useAccess();
  return useQuery({ ...openSalesQuery, refetchInterval: LIVE, enabled: can("sales.view") });
}

/**
 * B04. Shows the sale from the list at once, while the newest version loads. That copy also stays when loading fails,
 * and `dataUpdatedAt` tells how old it is.
 */
export function useSale(number: string) {
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery<BuyerSale>({
    queryKey: saleKey(number),
    queryFn: ({ signal }) => api.getSale(number, { signal }),
    initialData: () => fromCopies(client, [number])?.sales[0],
    initialDataUpdatedAt: () => fromCopies(client, [number])?.updatedAt,
    refetchInterval: LIVE,
    enabled: can("sales.view"),
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The basket stays on the phone, so it can hold a sale that the server no longer has. Asks twice before believing
 * that, because the basket then takes the goods out for good.
 */
async function getSaleIfExists(number: string, signal: AbortSignal): Promise<BuyerSale | null> {
  for (const wait of [0, 1000]) {
    await pause(wait);
    try {
      return await api.getSale(number, { signal });
    } catch (error) {
      if (!(error instanceof ApiError && error.code === "NOT_FOUND")) throw error;
    }
  }
  return null;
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
    queryFn: async ({ signal }) => {
      const answers = await Promise.all(numbers.map((number) => getSaleIfExists(number, signal)));
      const sales = answers.filter((sale) => sale !== null);
      // Here every sale gets a copy, also a closed one, because this query keeps nothing itself.
      for (const sale of sales) client.setQueryData(saleKey(sale.number), sale);
      return sales;
    },
    // An answer without a sale must not come back when the buyer adds goods of that sale again.
    gcTime: 0,
    // Taking a sale out of the basket changes the key. The rest must not disappear while it loads, or when that fails.
    initialData: () => fromCopies(client, numbers)?.sales,
    initialDataUpdatedAt: () => fromCopies(client, numbers)?.updatedAt,
    refetchInterval: numbers.length > 0 && LIVE,
    enabled: can("sales.view"),
  });
}
