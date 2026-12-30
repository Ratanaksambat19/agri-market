"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "@agri/api";
import { Button, Notice, ScreenLayout, TextField } from "@agri/ui";
import { signIn, testPeople } from "@/auth";
import { t } from "@/lib/i18n";
import { useSignIn } from "@/queries/session";

/** Only signs in. SignInRoute then opens the page the person wanted. */
export function SignInScreen() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const send = useSignIn();
  const isComplete = username.trim() !== "" && password !== "";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // The Enter key of the phone sends too, also while the button is off or busy.
    if (isComplete && !send.isPending) send.mutate({ username: username.trim(), password });
  };

  return (
    <ScreenLayout title={t("app.name")} subtitle={t("auth.title")}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField type="username" label={t("auth.username")} value={username} onChange={setUsername} />
        <TextField type="password" label={t("auth.password")} value={password} onChange={setPassword} />
        {send.error && <Notice tone="warning">{messageOf(send.error)}</Notice>}
        <Button type="submit" disabled={!isComplete} loading={send.isPending}>{t("auth.title")}</Button>
        <p className="text-center text-sm text-muted">{t("auth.help")}</p>
      </form>
      {testPeople.length > 0 && (
        <section className="mt-8 flex flex-col gap-2">
          <h2 className="text-sm text-muted">{t("auth.testPeople")}</h2>
          {testPeople.map(({ id, name }) => (
            <Button key={id} variant="secondary" loading={false} onClick={() => signIn(id)}>
              {name} ({id})
            </Button>
          ))}
        </section>
      )}
    </ScreenLayout>
  );
}

function messageOf(error: Error): string {
  const status = error instanceof ApiError ? error.status : 0;
  // 400: the server does not even accept such a name or password.
  if (status === 401 || status === 400) return t("auth.wrong");
  return status === 429 ? t("auth.tooMany") : t("auth.failed");
}
