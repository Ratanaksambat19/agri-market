import Link from "next/link";
import type { ComponentProps } from "react";

const styles = {
  base: "flex min-h-12 w-full items-center justify-center rounded-button px-4 py-2.5 text-center font-semibold transition-colors",
  primary: "bg-primary text-white active:bg-primary/90 disabled:bg-neutral-bg disabled:text-neutral",
  secondary: "border-2 border-primary bg-white text-primary active:bg-primary-tint disabled:opacity-60",
};
type Variant = "primary" | "secondary";

const className = (variant: Variant) => `${styles.base} ${styles[variant]}`;

export function Button({ variant = "primary", ...props }: Omit<ComponentProps<"button">, "className"> & { variant?: Variant }) {
  return <button type="button" {...props} className={className(variant)} />;
}

export function ButtonLink({ variant = "primary", ...props }: Omit<ComponentProps<typeof Link>, "className"> & { variant?: Variant }) {
  return <Link {...props} className={className(variant)} />;
}
