import type { ReactNode } from "react";

export function Card({ children, className = "p-3.5" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card border border-line bg-white ${className}`}>{children}</div>;
}

/** A label on the left and a value on the right. */
export function Row({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      {/* When there is no room, the label goes on two lines first. With very large text the value does too. */}
      <span className="shrink-999">{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}
