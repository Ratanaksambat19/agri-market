interface Props {
  value: number;
  max: number;
  /** For screen readers. */
  label: string;
}

export function ProgressBar({ value, max, label }: Props) {
  // Nothing to do yet is an empty bar, not a division by zero.
  const part = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(part * 100)}
      className="h-2 overflow-hidden rounded-full bg-line"
    >
      <div className="h-full rounded-full bg-primary" style={{ width: `${part * 100}%` }} />
    </div>
  );
}
