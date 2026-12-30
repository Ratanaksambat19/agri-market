interface Props {
  value: number;
  max: number;
  /** For screen readers. */
  label: string;
}

export function ProgressBar({ value, max, label }: Props) {
  // Nothing to do yet is an empty bar, not a division by zero.
  const percent = max > 0 && value > 0 ? Math.min((value * 100) / max, 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      // Rounded down, so nobody hears 100% before the last one is done.
      aria-valuenow={Math.floor(percent)}
      className="h-2 overflow-hidden rounded-full bg-line"
    >
      {/* The first one of many already shows. */}
      <div className={`h-full rounded-full bg-primary ${percent > 0 ? "min-w-2" : ""}`} style={{ width: `${percent}%` }} />
    </div>
  );
}
