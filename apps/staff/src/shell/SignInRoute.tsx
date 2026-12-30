"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { AccessProvider } from "@/access";
import { useSession } from "@/auth";
import { SignInScreen } from "@/features/auth/SignInScreen";
import { Redirect } from "./Redirect";
import { safeNext } from "./safeNext";
import { ScreenSkeleton } from "./ScreenSkeleton";

const NOBODY = { signedIn: false, permissions: {}, pointIds: [] };
const TABS = ["/", "/sales", "/items", "/deliveries", "/account"];

/** Leaves as soon as someone is signed in, for the page they wanted. So the screen only has to sign in. */
export function SignInRoute() {
  const next = safeNext(useSearchParams().get("next"));
  const { signedIn } = useSession();
  const router = useRouter();

  // Loads the first pages early. If the signal goes away while someone signs in, the app still opens.
  useEffect(() => {
    [next, ...TABS].forEach((path) => router.prefetch(path));
  }, [router, next]);

  if (signedIn === null) return <ScreenSkeleton />;
  if (signedIn) return <Redirect to={next} />;
  return <AccessProvider grant={NOBODY}><SignInScreen /></AccessProvider>;
}
