"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { NO_SLIDE } from "@agri/ui";
import { ScreenSkeleton } from "@/components/Screen";
import { getStartParam } from "@/lib/telegram";

/** The page a link asks for. Anyone can make a link, so only a number becomes part of an address. */
function pageOf(link: string | null): string | undefined {
  if (!link) return;
  if (/^SO-\d{1,10}$/.test(link)) return `/sales/${link}`;
  // "Show pickup code" in the bot's message: the order number, alone or with a word, such as pickup_0147.
  const order = /^(?!so[-_])(?:[a-z]+[-_])?(\d{4,10})(?:[-_][a-z]+)?$/i.exec(link)?.[1];
  if (order) return `/orders/${order}/pickup`;
}

/** Opens the sale or the pickup code from the link, or all open sales. RequireBuyer asks for sign-in on the way. */
export function EntryRedirect() {
  const router = useRouter();
  // Read again each time, not kept in a state. Next.js shows this same screen again for the next post of the demo channel.
  const fromUrl = useSearchParams().get("startapp");

  useEffect(() => {
    // The address first: it is newer than what Telegram got when the app opened.
    router.replace(pageOf(fromUrl) ?? pageOf(getStartParam()) ?? "/sales", NO_SLIDE);
  }, [fromUrl, router]);

  return <ScreenSkeleton />;
}
