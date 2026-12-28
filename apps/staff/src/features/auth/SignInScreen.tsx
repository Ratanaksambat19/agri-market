"use client";

import { AlertIcon, Button, Message, ScreenLayout } from "@agri/ui";
import { signIn, testPeople } from "@/auth";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";

/** Only signs in. SignInRoute then opens the page the person wanted. */
export function SignInScreen() {
  return (
    <ScreenLayout title={t("app.name")} subtitle={t("auth.title")}>
      {testPeople.length === 0 ? (
        <Message icon={<AlertIcon className="size-12" />} title={t("auth.unavailable")} text={t("auth.contactIt")} />
      ) : (
        <StubNote task="STAFF-1">
          {testPeople.map(({ id, name }) => (
            <Button key={id} variant="secondary" onClick={() => signIn(id)}>
              {name} ({id})
            </Button>
          ))}
        </StubNote>
      )}
    </ScreenLayout>
  );
}
