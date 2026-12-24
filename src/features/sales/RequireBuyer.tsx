"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ScreenSkeleton } from "@/components/Screen";
import { useBuyer } from "@/lib/api/hooks";

/** Sends people who are not signed in to the welcome screen, then back here. */
export function RequireBuyer({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: buyer, isPending } = useBuyer();
  const signedOut = !isPending && !buyer;

  useEffect(() => {
    if (signedOut) router.replace(`/welcome?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, pathname, router]);

  return buyer ? children : <ScreenSkeleton />;
}
