"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { t } from "@agri/shared";
import { Button, ButtonLink } from "./Button";
import { AlertIcon } from "./icons";
import { Message } from "./Message";
import { GO_BACK } from "./ScreenTransition";
import { Skeleton } from "./Skeleton";

interface Props<T> {
  query: UseQueryResult<T>;
  /** What to show when the thing in the address does not exist. Without it, that looks like any other error. */
  notFound?: { title: string; text: string; link: { href: string; label: string } };
  skeleton?: string[];
  children: (data: T) => ReactNode;
}

// Reads only the code, so any error that has one works.
const isNotFound = (error: Error | null) => error !== null && "code" in error && error.code === "NOT_FOUND";

/** Loading, error and data for one query. Old data stays on screen if a refresh fails. */
export function QueryState<T>({ query, notFound, skeleton, children }: Props<T>) {
  const { error, isTrying, tryAgain } = useLastError(query);
  if (query.data !== undefined) return children(query.data);
  // A first load on an offline phone is paused, not failed. It goes on by itself when the connection returns.
  if (query.isPending && !query.isPaused && !error) return <Skeleton blocks={skeleton} />;
  if (notFound && isNotFound(error)) {
    return (
      <Message icon={<AlertIcon className="size-12" />} title={notFound.title} text={notFound.text}>
        <ButtonLink href={notFound.link.href} {...GO_BACK}>{notFound.link.label}</ButtonLink>
      </Message>
    );
  }
  return (
    <div role="alert">
      <Message icon={<AlertIcon className="size-12" />} title={t("error.title")} text={t("error.text")}>
        <Button loading={isTrying} onClick={tryAgain}>{t("common.tryAgain")}</Button>
      </Message>
    </div>
  );
}

/**
 * A list without data asks again every few seconds. React Query then forgets the error and starts at "pending",
 * so the message and the button would go away under the finger. This keeps the error until there is a new answer.
 */
function useLastError<T>(query: UseQueryResult<T>) {
  const { error, errorUpdatedAt } = query;
  const [last, setLast] = useState({ error, at: errorUpdatedAt });
  if (error && error !== last.error) setLast({ error, at: errorUpdatedAt });

  // Only after a tap. When the button also waited for each background refresh, nobody could press it then.
  const [pressed, setPressed] = useState(false);
  async function tryAgain() {
    setPressed(true);
    await query.refetch();
    setPressed(false);
  }

  return {
    // The time tells whose error it is, because the address can change to another sale or order.
    error: error ?? (last.at === errorUpdatedAt ? last.error : null),
    // On an offline phone nothing is fetching, and then the button stays free.
    // Read only after a tap: a screen that reads isFetching is drawn again at every refresh.
    isTrying: pressed && query.isFetching,
    tryAgain,
  };
}
