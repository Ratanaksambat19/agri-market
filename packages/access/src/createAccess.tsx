"use client";

import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ComponentProps, type ReactNode } from "react";
import { t } from "@agri/shared";
import { AlertIcon, Button, ButtonLink, Message, Skeleton } from "@agri/ui";
import { isAllowed, type ActionContext, type ActionRule, type Grant } from "./isAllowed";

/** TypeScript asks for pointId and status only when the action needs them. */
type ContextFor<R> = (R extends { point: true } ? { pointId: string } : { pointId?: undefined }) &
  (R extends { when: readonly string[] } ? { status: string } : { status?: undefined });

/** While the grant is loading, only public actions are allowed. */
const NOTHING_YET: Grant = { signedIn: false, permissions: {}, pointIds: [] };

function NoAccess() {
  return (
    <div role="alert">
      <Message icon={<AlertIcon className="size-12" />} title={t("error.noAccess")} />
    </div>
  );
}

/**
 * Each app calls this once, with its own list of actions.
 * The file that calls it must start with "use client". A server component cannot call it.
 */
export function createAccess<const T extends Record<string, ActionRule>>(actions: T) {
  type Action = keyof T & string;
  type Props<A extends Action> = { action: A } & ContextFor<T[A]>;
  type CanProps<A extends Action> = Props<A> & { fallback?: ReactNode; children: ReactNode };

  const GrantContext = createContext<Grant | null | undefined>(undefined);

  /** Pass null until the first answer, and keep the old grant while a new one is loading. */
  function AccessProvider({ grant, children }: { grant: Grant | null; children: ReactNode }) {
    return <GrantContext value={grant}>{children}</GrantContext>;
  }

  function useGrant() {
    const grant = useContext(GrantContext);
    if (grant === undefined) throw new Error("useAccess needs an AccessProvider");
    return grant;
  }

  function useAccess() {
    const grant = useGrant() ?? NOTHING_YET;
    return useMemo(
      () => ({ can: (action: Action, context?: ActionContext) => isAllowed(grant, actions[action], context) }),
      [grant],
    );
  }

  /** Shows its children only when the action is allowed. */
  function Can<A extends Action>({ action, pointId, status, fallback = null, children }: CanProps<A>) {
    return useAccess().can(action, { pointId, status }) ? children : fallback;
  }

  /** For a whole page. Says "You cannot open this page" when the action is not allowed, but not before that is known. */
  function RequireAccess<A extends Action>({ action, pointId, status, fallback = <NoAccess />, children }: CanProps<A>) {
    const loading = useGrant() === null;
    if (useAccess().can(action, { pointId, status })) return children;
    return loading ? <Skeleton /> : fallback;
  }

  /** A button that is not drawn when the action is not allowed. */
  function ActionButton<A extends Action>({ action, pointId, status, ...props }: Props<A> & Omit<ComponentProps<typeof Button>, "action">) {
    return useAccess().can(action, { pointId, status }) ? <Button {...props} /> : null;
  }

  function ActionLink<A extends Action>({ action, pointId, status, ...props }: Props<A> & Omit<ComponentProps<typeof ButtonLink>, "action">) {
    return useAccess().can(action, { pointId, status }) ? <ButtonLink {...props} /> : null;
  }

  /**
   * useMutation that refuses to send a request the person may not make. The mutation then fails with an error.
   * It also fails at once on an offline phone. React Query would wait and send it later, and a payment must never do that.
   */
  function useActionMutation<A extends Action, Data, Variables = void>(
    action: A,
    context: ContextFor<T[A]>,
    options: Omit<UseMutationOptions<Data, Error, Variables>, "mutationFn" | "networkMode"> & {
      mutationFn: (variables: Variables) => Promise<Data>;
      networkMode?: never;
    },
  ) {
    const { can } = useAccess();
    return useMutation({
      ...options,
      networkMode: "always",
      mutationFn: async (variables: Variables) => {
        if (!can(action, context)) throw new Error(`Not allowed: ${action}`);
        return options.mutationFn(variables);
      },
    });
  }

  return { AccessProvider, useAccess, Can, RequireAccess, ActionButton, ActionLink, useActionMutation };
}
