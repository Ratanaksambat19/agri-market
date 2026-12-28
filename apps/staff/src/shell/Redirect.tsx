"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { NO_SLIDE } from "@agri/ui";
import { ScreenSkeleton } from "./ScreenSkeleton";

/** Opens another page instead of this one. Going back skips this one. */
export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => router.replace(to, NO_SLIDE), [router, to]);
  return <ScreenSkeleton />;
}
