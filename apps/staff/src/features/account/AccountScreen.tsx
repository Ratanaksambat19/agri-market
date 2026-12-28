"use client";

import { Button, Card, ScreenLayout } from "@agri/ui";
import { signOut } from "@/auth";
import { t } from "@/lib/i18n";
import { useMe } from "@/queries/me";
import { StaffTabs } from "@/shell/StaffTabs";
import { StubNote } from "@/shell/StubNote";

export function AccountScreen() {
  const { data: me } = useMe();
  return (
    <ScreenLayout title={t("account.title")} tabs={<StaffTabs current="account" />}>
      <StubNote task="STAFF-21">
        {me && <Card>{me.name}, {me.role.name}</Card>}
        <Button variant="secondary" onClick={signOut}>{t("shell.signOut")}</Button>
      </StubNote>
    </ScreenLayout>
  );
}
