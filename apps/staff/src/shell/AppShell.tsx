"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import type { Grant } from "@agri/access";
import { ApiError, type StaffMe } from "@agri/api";
import { AccessProvider } from "@/access";
import { useSession } from "@/auth";
import { NotReadyScreen } from "@/features/auth/NotReadyScreen";
import { t } from "@/lib/i18n";
import { useMe } from "@/queries/me";
import { QueryScreen } from "./QueryScreen";
import { Redirect } from "./Redirect";
import { ScreenSkeleton } from "./ScreenSkeleton";

/** Around every page for staff. Finds out who is signed in and what they may do, before any screen is drawn. */
export function AppShell({ children }: { children: ReactNode }) {
  const { signedIn, comeBack } = useSession();
  if (signedIn === null) return <ScreenSkeleton />;
  if (!signedIn) return comeBack ? <SignInAndComeBack /> : <Redirect to="/sign-in" />;
  return <WithGrant>{children}</WithGrant>;
}

/** Remembers the whole address. What comes after "?" can say where a form goes when it is done. */
function SignInAndComeBack() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  return <Redirect to={`/sign-in?next=${encodeURIComponent(query ? `${pathname}?${query}` : pathname)}`} />;
}

function WithGrant({ children }: { children: ReactNode }) {
  const me = useMe();
  // React Query forgets the error while it asks again. The message stays until there is another answer.
  const [wasNotReady, setWasNotReady] = useState(false);
  const isNotReady = me.isPending ? wasNotReady : me.error instanceof ApiError && me.error.code === "ACCOUNT_NOT_SET_UP";
  if (isNotReady !== wasNotReady) setWasNotReady(isNotReady);
  // Also when it happens later, while the old answer is still there.
  if (isNotReady) return <NotReadyScreen isTrying={me.isFetching} onTryAgain={() => void me.refetch()} />;
  // Only the first time. An offline phone and a second try need the header, with the offline bar and "Try again".
  if (me.isPending && !me.isPaused && me.errorUpdateCount === 0) return <ScreenSkeleton />;
  return (
    <QueryScreen query={me} title={t("app.name")}>
      {(data) => <SignedIn me={data}>{children}</SignedIn>}
    </QueryScreen>
  );
}

function SignedIn({ me, children }: { me: StaffMe; children: ReactNode }) {
  const grant = useMemo(
    (): Grant => ({ signedIn: true, permissions: me.permissions, pointIds: me.points.map(({ id }) => id) }),
    [me],
  );
  return <AccessProvider grant={grant}>{children}</AccessProvider>;
}
