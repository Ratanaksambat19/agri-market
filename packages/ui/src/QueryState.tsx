"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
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

// Reads only the code, because the buyer app still has its own ApiError until FND-9.
const isNotFound = (error: Error | null) => error !== null && "code" in error && error.code === "NOT_FOUND";

/** Loading, error and data for one query. Old data stays on screen if a refresh fails. */
export function QueryState<T>({ query, notFound, skeleton, children }: Props<T>) {
  if (query.data !== undefined) return children(query.data);
  // A first load on an offline phone is paused, not failed. It goes on by itself when the connection returns.
  if (query.isPending && !query.isPaused) return <Skeleton blocks={skeleton} />;
  if (notFound && isNotFound(query.error)) {
    return (
      <Message icon={<AlertIcon className="size-12" />} title={notFound.title} text={notFound.text}>
        <ButtonLink href={notFound.link.href} {...GO_BACK}>{notFound.link.label}</ButtonLink>
      </Message>
    );
  }
  return (
    <div role="alert">
      <Message icon={<AlertIcon className="size-12" />} title={t("error.title")} text={t("error.text")}>
        <Button onClick={() => query.refetch()}>{t("common.tryAgain")}</Button>
      </Message>
    </div>
  );
}
