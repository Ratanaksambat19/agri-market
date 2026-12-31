"use client";

import { useState } from "react";
import type { StaffMe } from "@agri/api";
import { Button, Card, ConfirmSheet, DownloadIcon, OptionButtons, PullToRefresh, RichText, ScreenLayout, Sheet, UserIcon } from "@agri/ui";
import { signOut } from "@/auth";
import { getLocale, languages, setLocale, t, type Locale } from "@/lib/i18n";
import { askToInstall, isApple, useInstalled } from "@/lib/install";
import { useMe } from "@/queries/me";
import { StaffTabs } from "@/shell/StaffTabs";

export function AccountScreen() {
  const { data: me, refetch } = useMe();
  return (
    <ScreenLayout title={t("account.title")} tabs={<StaffTabs current="account" />}>
      <PullToRefresh onRefresh={() => refetch()}>
        <div className="flex flex-col gap-3">
          {me && <Person me={me} />}
          <p className="flex gap-2.5 rounded-button bg-neutral-bg px-3.5 py-3 text-sm/normal text-neutral">
            <UserIcon className="size-5" />
            <span className="min-w-0 break-words">{t("account.contactIt")}</span>
          </p>
          <div className="py-2">
            <OptionButtons
              label={t("account.language")}
              // AppGate draws every screen again in the other language, this one too.
              value={getLocale()}
              onChange={(locale) => setLocale(locale as Locale)}
              options={languages.map(({ locale, name }) => ({ value: locale, label: name }))}
              columns={2}
            />
          </div>
          <Install />
          <SignOut />
        </div>
      </PullToRefresh>
    </ScreenLayout>
  );
}

function Person({ me }: { me: StaffMe }) {
  const rows = [
    { label: t("account.role"), values: [me.role.name] },
    { label: t("account.points"), values: me.points.length > 0 ? me.points.map(({ name }) => name) : [t("account.noPoints")] },
    { label: t("account.username"), values: [me.username] },
  ];
  return (
    <>
      <div className="flex flex-col items-center gap-1.5 py-2 text-center">
        <span aria-hidden="true" className="flex size-19 items-center justify-center rounded-full bg-primary text-[28px]/normal font-bold text-white">
          {Array.from(me.name)[0]}
        </span>
        <h2 className="max-w-full text-xl/normal font-bold break-words">{me.name}</h2>
        <p className="text-[15px]/normal text-muted">{me.role.name}</p>
      </div>
      <Card className="px-3.5 py-1">
        <dl className="divide-y divide-line text-[15px]/normal">
          {rows.map(({ label, values }) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-3 py-2.5">
              <dt>{label}</dt>
              <dd className="ml-auto min-w-0 text-right font-semibold break-words">
                {values.map((value) => <span key={value} className="block">{value}</span>)}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}

/** One tap where the browser can ask. Everywhere else, such as on an iPhone, it shows how to do it by hand. */
function Install() {
  const installed = useInstalled();
  const [isOpen, setOpen] = useState(false);
  if (installed) return null;
  const steps = isApple()
    ? [t("account.installSafari"), t("account.installShare"), t("account.installAddApple"), t("account.installSignIn")]
    : [t("account.installChrome"), t("account.installMenu"), t("account.installAdd")];
  return (
    <>
      <Button
        variant="secondary"
        icon={<DownloadIcon />}
        onClick={() => {
          if (!askToInstall()) setOpen(true);
        }}
      >
        {t("account.install")}
      </Button>
      <Sheet open={isOpen} title={t("account.install")} onClose={() => setOpen(false)}>
        <ol className="flex list-decimal flex-col gap-3 pl-6">
          {steps.map((step) => <li key={step}><RichText text={step} /></li>)}
        </ol>
      </Sheet>
    </>
  );
}

function SignOut() {
  const [isAsking, setAsking] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setAsking(true)}>{t("shell.signOut")}</Button>
      <ConfirmSheet
        open={isAsking}
        title={t("account.signOutTitle")}
        onClose={() => setAsking(false)}
        // Signing out also forgets everything the server sent, and opens the sign-in page.
        confirm={<Button onClick={signOut}>{t("shell.signOut")}</Button>}
        cancelLabel={t("account.stay")}
      >
        <p>{t("account.signOutText")}</p>
      </ConfirmSheet>
    </>
  );
}
