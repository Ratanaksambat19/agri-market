"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toast } from "@agri/ui";
import { ApiContext, connect } from "@/api";

export function Providers({ children }: { children: ReactNode }) {
  const [{ api, queryClient }] = useState(connect);
  return (
    <QueryClientProvider client={queryClient}>
      <ApiContext value={api}>
        {children}
        <Toast />
      </ApiContext>
    </QueryClientProvider>
  );
}
