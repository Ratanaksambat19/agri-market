import type { ReactNode } from "react";

/** A centred message for empty, closed, finished and error states. */
export function Message({ icon, title, text, children }: { icon?: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-2 pt-10 pb-6 text-center">
      {icon && <span className="mb-4 text-primary">{icon}</span>}
      <h2 className="text-2xl font-bold">{title}</h2>
      {text && <p className="mt-2 text-muted">{text}</p>}
      {children && <div className="mt-5 w-full">{children}</div>}
    </div>
  );
}
