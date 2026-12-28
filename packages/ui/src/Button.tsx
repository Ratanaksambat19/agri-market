import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Spinner } from "./Spinner";

const styles = {
  base: "flex min-h-12 w-full items-center justify-center rounded-button px-4 py-2.5 text-center font-semibold transition-colors",
  primary: "bg-primary text-white active:bg-primary/90 disabled:bg-neutral-bg disabled:text-neutral",
  secondary: "border-2 border-primary bg-white text-primary active:bg-primary-tint disabled:opacity-60",
};
type Variant = "primary" | "secondary";

const className = (variant: Variant) => `${styles.base} ${styles[variant]}`;

interface ButtonProps extends Omit<ComponentProps<"button">, "className"> {
  variant?: Variant;
  /** Shows a spinner, and cannot be pressed again until it is false. */
  loading?: boolean;
  /** Before the text. */
  icon?: ReactNode;
}

export function Button({ variant = "primary", loading = false, icon, disabled, children, ...props }: ButtonProps) {
  const start = loading ? <Spinner /> : icon;
  return (
    <button type="button" {...props} disabled={disabled || loading} aria-busy={loading || undefined} className={className(variant)}>
      {start && <span className="mr-2 flex shrink-0">{start}</span>}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = "primary", ...props }: Omit<ComponentProps<typeof Link>, "className"> & { variant?: Variant }) {
  return <Link {...props} className={className(variant)} />;
}
