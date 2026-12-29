"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { NO_SLIDE } from "@agri/ui";
import { ScreenSkeleton } from "@/components/Screen";
import { usePreload } from "@/components/usePreload";
import { useSession, useStartSession } from "@/queries/session";
import { isReturning } from "./returning";
import { SessionErrorScreen } from "./SessionErrorScreen";

/** Starts a session when the app opens. The first time, the buyer goes to the welcome screen, then back here. */
export function RequireBuyer({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useSession();
  const { mutate: start, isPending, isError, error } = useStartSession();
  usePreload(status === "signed-in");

  useEffect(() => {
    // After an error only the buyer tries again. Otherwise refused Telegram data would be sent without end.
    // The status changes a moment before the error arrives here, so this also waits for that.
    if (status !== "signed-out" || isPending || isError) return;
    if (isReturning()) start();
    // With what comes after "?", such as ?placed=1.
    else router.replace(`/welcome?next=${encodeURIComponent(pathname + window.location.search)}`, NO_SLIDE);
  }, [status, isPending, isError, start, pathname, router]);

  if (status === "signed-in") return children;
  return isError ? <SessionErrorScreen error={error} onRetry={() => start()} /> : <ScreenSkeleton />;
}
