"use client";

import { NO_SLIDE } from "@/components/ScreenTransition";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ScreenSkeleton } from "@/components/Screen";
import { usePreload } from "@/components/usePreload";
import { useBuyer } from "@/lib/api/hooks";

/** Sends people who are not signed in to the welcome screen, then back here. */
export function RequireBuyer({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: buyer, isPending } = useBuyer();
  const signedOut = !isPending && !buyer;
  usePreload(Boolean(buyer));

  useEffect(() => {
    if (signedOut) router.replace(`/welcome?next=${encodeURIComponent(pathname)}`, NO_SLIDE);
  }, [signedOut, pathname, router]);

  return buyer ? children : <ScreenSkeleton />;
}
