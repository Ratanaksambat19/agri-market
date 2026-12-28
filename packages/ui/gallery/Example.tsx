import type { ReactNode } from "react";

/** One state of a component, with its name above it. */
export function Example({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-[13px] leading-5 text-muted">{name}</h3>
      {children}
    </section>
  );
}
