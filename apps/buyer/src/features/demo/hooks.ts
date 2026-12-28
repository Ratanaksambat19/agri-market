import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mock } from "@/lib/api/mock";

export const useChannelPosts = () =>
  useQuery({ queryKey: ["channel"], queryFn: mock.demoApi.getChannelPosts, refetchInterval: 10_000 });

export const useBotMessages = () =>
  useQuery({ queryKey: ["bot"], queryFn: mock.demoApi.getBotMessages, refetchInterval: 5_000 });

/** Runs a staff-side action, then refreshes every screen. The action returns the text to show. */
export function useDemoAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: () => Promise<string>) => action(),
    onSettled: () => client.invalidateQueries(),
  });
}
