import type { ComponentProps, ReactNode } from "react";
import { QueryState, ScreenLayout } from "@agri/ui";

interface Props<T> extends ComponentProps<typeof QueryState<T>> {
  /** For the screen while there is no data yet. */
  title: string;
  back?: string;
  children: (data: T) => ReactNode;
}

/** QueryState for a whole screen: loads what decides which screen to show, then that screen takes over. */
export function QueryScreen<T>({ title, back, children, ...state }: Props<T>) {
  if (state.query.data !== undefined) return children(state.query.data);
  return (
    <ScreenLayout title={title} back={back}>
      <QueryState {...state}>{children}</QueryState>
    </ScreenLayout>
  );
}
