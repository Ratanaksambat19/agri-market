import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { mock } from "./mock";
import type { Buyer, BuyerApi, CreateOrderInput, Order, Sale } from "./types";

// To connect the real backend, change this one line.
const api: BuyerApi = mock.buyerApi;

const LIVE = 10_000;

export function useBuyer() {
  return useQuery({ queryKey: ["buyer"], queryFn: api.getBuyer, staleTime: Infinity });
}

export function useSignIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.signIn,
    onSuccess: (buyer: Buyer) => client.setQueryData(["buyer"], buyer),
  });
}

export function useOpenSales(enabled = true) {
  return useQuery({
    queryKey: ["sales"],
    queryFn: api.getOpenSales,
    refetchInterval: LIVE,
    enabled,
  });
}

export function useSale(number: string | undefined) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ["sale", number],
    queryFn: () => api.getSale(number ?? ""),
    // The list already has this sale, so show it at once while the latest loads.
    placeholderData: () => client.getQueryData<Sale[]>(["sales"])?.find((sale) => sale.number === number),
    refetchInterval: LIVE,
    enabled: number !== undefined,
  });
}

export function useDropoffPoints() {
  return useQuery({
    queryKey: ["dropoff-points"],
    queryFn: api.getDropoffPoints,
    staleTime: Infinity,
  });
}

export function useOrders() {
  return useQuery({ queryKey: ["orders"], queryFn: api.getOrders, refetchInterval: LIVE });
}

/** Loads what the main screens need before the buyer opens them. */
export function usePrefetchData() {
  const client = useQueryClient();
  return useCallback(
    (signedIn: boolean) => {
      void client.prefetchQuery({ queryKey: ["sales"], queryFn: api.getOpenSales, staleTime: LIVE });
      void client.prefetchQuery({ queryKey: ["dropoff-points"], queryFn: api.getDropoffPoints, staleTime: Infinity });
      if (signedIn) void client.prefetchQuery({ queryKey: ["orders"], queryFn: api.getOrders, staleTime: LIVE });
    },
    [client],
  );
}

/** Checks every 2 seconds while a payment is pending, then more slowly. */
export function useOrder(number: string | undefined) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ["order", number],
    queryFn: () => api.getOrder(number ?? ""),
    placeholderData: () => client.getQueryData<Order[]>(["orders"])?.find((order) => order.number === number),
    refetchInterval: (query) =>
      query.state.data?.status === "pending_payment" ? 2_000 : LIVE,
    enabled: number !== undefined,
  });
}

export function useCreateOrder() {
  const client = useQueryClient();
  return useMutation<Order, Error, CreateOrderInput>({
    mutationFn: api.createOrder,
    onSuccess: (order) => client.setQueryData(["order", order.number], order),
    // Kg left changed, or was out of date.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["sale"] });
      void client.invalidateQueries({ queryKey: ["sales"] });
      void client.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useStartPayment() {
  return useMutation({ mutationFn: api.startPayment });
}
