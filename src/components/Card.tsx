import type { ReactNode } from "react";

export function Card({ children, className = "p-3.5" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card border border-line bg-white ${className}`}>{children}</div>;
}

/** A label on the left and a value on the right. */
export function Row({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span>{label}</span>
      <span className="shrink-0 font-semibold">{value}</span>
    </div>
  );
}
