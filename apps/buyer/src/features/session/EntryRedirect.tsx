"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { NO_SLIDE } from "@agri/ui";
import { ScreenSkeleton } from "@/components/Screen";
import { getStartParam } from "@/lib/telegram";

/** Anyone can make a link, so only a sale number becomes part of an address. */
const isSaleNumber = (text: string | null) => text !== null && /^SO-\d{1,10}$/.test(text);

/** Opens the sale from the link, or all open sales. RequireBuyer asks for sign-in on the way. */
export function EntryRedirect() {
  const router = useRouter();
  // Read again each time, not kept in a state. Next.js shows this same screen again for the next post of the demo channel.
  const fromUrl = useSearchParams().get("startapp");

  useEffect(() => {
    // The address first: it is newer than what Telegram got when the app opened.
    const sale = [fromUrl, getStartParam()].find(isSaleNumber);
    router.replace(sale ? `/sales/${sale}` : "/sales", NO_SLIDE);
  }, [fromUrl, router]);

  return <ScreenSkeleton />;
}
