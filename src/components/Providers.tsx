"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { DEMO } from "@/features/demo/config";
import { DemoPanel } from "@/features/demo/DemoPanel";
import { ApiError } from "@/lib/api/types";
import { Toast } from "./Toast";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: (count, error) => !(error instanceof ApiError) && count < 2 },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      {children}
      {DEMO && <DemoPanel />}
      <Toast />
    </QueryClientProvider>
  );
}
