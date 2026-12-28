"use client";

import { useSearchParams } from "next/navigation";
import { useSession } from "@/auth";
import { SignInScreen } from "@/features/auth/SignInScreen";
import { Redirect } from "./Redirect";
import { safeNext } from "./safeNext";
import { ScreenSkeleton } from "./ScreenSkeleton";

/** Leaves as soon as someone is signed in, for the page they wanted. So the screen only has to sign in. */
export function SignInRoute() {
  const next = safeNext(useSearchParams().get("next"));
  const { signedIn } = useSession();
  if (signedIn === null) return <ScreenSkeleton />;
  return signedIn ? <Redirect to={next} /> : <SignInScreen />;
}
