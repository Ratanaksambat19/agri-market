"use client";

import { NO_SLIDE } from "@/components/ScreenTransition";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ScreenSkeleton } from "@/components/Screen";
import { useBuyer } from "@/lib/api/hooks";
import { getStartParam } from "@/lib/telegram";

/** Opens the sale from the link, or all open sales. Asks for sign-in first. */
export function EntryRedirect() {
  const router = useRouter();
  const fromUrl = useSearchParams().get("startapp");
  const buyer = useBuyer();

  useEffect(() => {
    if (buyer.isPending) return;
    const start = fromUrl ?? getStartParam() ?? "";
    const target = /^SO-\d+$/.test(start) ? `/sales/${start}` : "/sales";
    router.replace(buyer.data ? target : `/welcome?next=${encodeURIComponent(target)}`, NO_SLIDE);
  }, [buyer.isPending, buyer.data, fromUrl, router]);

  return <ScreenSkeleton />;
}
