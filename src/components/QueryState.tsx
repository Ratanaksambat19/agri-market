"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api/types";
import { copy } from "@/lib/copy";
import { Button, ButtonLink } from "./Button";
import { AlertIcon } from "./icons";
import { Message } from "./Message";
import { Skeleton } from "./Skeleton";

interface Props<T> {
  query: UseQueryResult<T>;
  notFoundTitle?: string;
  skeleton?: string[];
  children: (data: T) => ReactNode;
}

/** Loading, error and data for one query. Old data stays on screen if a refresh fails. */
export function QueryState<T>({ query, notFoundTitle, skeleton, children }: Props<T>) {
  if (query.data !== undefined) return children(query.data);
  if (query.isPending) return <Skeleton blocks={skeleton} />;
  if (notFoundTitle && query.error instanceof ApiError && query.error.code === "NOT_FOUND") {
    return (
      <Message icon={<AlertIcon className="size-12" />} title={notFoundTitle} text={copy.error.notFoundText}>
        <ButtonLink href="/sales" {...GO_BACK}>{copy.sale.seeAll}</ButtonLink>
      </Message>
    );
  }
  return (
    <div role="alert">
      <Message icon={<AlertIcon className="size-12" />} title={copy.error.title} text={copy.error.text}>
        <Button onClick={() => query.refetch()}>{copy.error.retry}</Button>
      </Message>
    </div>
  );
}
