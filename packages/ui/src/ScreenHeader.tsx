import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { t } from "@agri/shared";
import { BackIcon, CloseIcon } from "./icons";
import { GO_BACK } from "./ScreenTransition";

// The parts of a header. ScreenLayout puts them together, and the buyer's Screen does it its own way.

/** For any icon button in a header. */
export const headerButton = "flex size-11 items-center justify-center rounded-button text-muted";

export function HeaderBar({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center gap-2 px-2 pt-(--safe-top)">{children}</div>;
}

/** Room for one button. Leave it empty on one side to keep the title in the middle. */
export function HeaderSlot({ children }: { children?: ReactNode }) {
  return <div className="w-11 shrink-0">{children}</div>;
}

interface HeaderTitleProps extends Omit<ComponentProps<"div">, "title" | "children"> {
  title: string;
  subtitle?: ReactNode;
  centered?: boolean;
}

export function HeaderTitle({ title, subtitle, centered = true, className = "", ...props }: HeaderTitleProps) {
  return (
    <div {...props} className={`min-w-0 flex-1 ${centered ? "text-center" : ""} ${className}`}>
      <h1 className="min-h-6 truncate text-[17px] leading-6 font-semibold">{title}</h1>
      {subtitle && (
        <p className={`flex items-center gap-1.5 text-[13px] leading-5 text-muted ${centered ? "justify-center" : ""}`}>
          {typeof subtitle === "string" ? <span className="truncate">{subtitle}</span> : subtitle}
        </p>
      )}
    </div>
  );
}

export function BackLink({ href, icon = "back" }: { href: string; icon?: "back" | "close" }) {
  return (
    <Link href={href} {...GO_BACK} aria-label={icon === "back" ? t("common.back") : t("common.close")} className={headerButton}>
      {icon === "back" ? <BackIcon /> : <CloseIcon />}
    </Link>
  );
}
