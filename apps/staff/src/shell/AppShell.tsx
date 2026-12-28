"use client";

import { usePathname } from "next/navigation";
import { useMemo, type ReactNode } from "react";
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
  const pathname = usePathname();
  const { signedIn, comeBack } = useSession();
  if (signedIn === null) return <ScreenSkeleton />;
  if (!signedIn) return <Redirect to={comeBack ? `/sign-in?next=${encodeURIComponent(pathname)}` : "/sign-in"} />;
  return <WithGrant>{children}</WithGrant>;
}

function WithGrant({ children }: { children: ReactNode }) {
  const me = useMe();
  // Also when it happens later, while the old answer is still there.
  if (me.error instanceof ApiError && me.error.code === "ACCOUNT_NOT_SET_UP") {
    return <NotReadyScreen onTryAgain={() => void me.refetch()} />;
  }
  if (me.isPending) return <ScreenSkeleton />;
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
