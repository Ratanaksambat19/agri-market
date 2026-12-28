"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { NO_SLIDE } from "@agri/ui";
import { ScreenSkeleton } from "@/components/Screen";
import { getStartParam } from "@/lib/telegram";

/** Opens the sale from the link, or all open sales. RequireBuyer asks for sign-in on the way. */
export function EntryRedirect() {
  const router = useRouter();
  const fromUrl = useSearchParams().get("startapp");

  useEffect(() => {
    const start = fromUrl ?? getStartParam() ?? "";
    router.replace(/^SO-\d+$/.test(start) ? `/sales/${start}` : "/sales", NO_SLIDE);
  }, [fromUrl, router]);

  return <ScreenSkeleton />;
}
