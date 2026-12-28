"use client";

import type { ReactNode } from "react";
import { AlertIcon, Message, ScreenLayout } from "@agri/ui";
import { useAccess, type StaffAction } from "@/access";
import { t } from "@/lib/i18n";
import { StaffTabs } from "./StaffTabs";

/** The `fallback` of every RequireAccess around a page. The tabs lead to what the person can open. */
export function NoAccessScreen() {
  return (
    <ScreenLayout title={t("app.name")} tabs={<StaffTabs />}>
      <div role="alert">
        <Message icon={<AlertIcon className="size-12" />} title={t("error.noAccess")} />
      </div>
    </ScreenLayout>
  );
}

/**
 * RequireAccess for a page about more than one drop-off point: may this person do it at any point?
 * RequireAccess itself always asks for the point.
 */
export function RequireAnyPoint({ action, children }: { action: StaffAction; children: ReactNode }) {
  return useAccess().can(action) ? children : <NoAccessScreen />;
}
