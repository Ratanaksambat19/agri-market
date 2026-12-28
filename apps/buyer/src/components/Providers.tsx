"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { Grant } from "@agri/access";
import { ApiError } from "@agri/api";
import { Toast } from "@agri/ui";
import { AccessProvider } from "@/access";
import { DEMO } from "@/features/demo/config";
import { DemoPanel } from "@/features/demo/DemoPanel";
import { useSession } from "@/queries/session";

const NOBODY: Grant = { signedIn: false, permissions: {}, pointIds: [] };
const BUYER: Grant = { ...NOBODY, signedIn: true };
/** Null means "not known yet", so no screen says "You cannot open this page" too early. */
const grants = { loading: null, "signed-out": NOBODY, "signed-in": BUYER };

/** The server understood the request and refused. Asking again gives the same answer. */
const isRefused = (error: Error) => error instanceof ApiError && error.status >= 400 && error.status < 500;

export function Providers({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: (count, error) => !isRefused(error) && count < 2 } } }),
  );
  return (
    <QueryClientProvider client={client}>
      <AccessProvider grant={grants[status]}>
        {children}
        {DEMO && <DemoPanel />}
        <Toast />
      </AccessProvider>
    </QueryClientProvider>
  );
}
