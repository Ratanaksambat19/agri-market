import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { t } from "@agri/shared";
import { BackIcon, CloseIcon } from "./icons";
import { GO_BACK } from "./ScreenTransition";

// The parts of a header. ScreenLayout puts them together, and the buyer's Screen does it its own way.

/** For any icon button in a header. */
export const headerButton = "flex size-11 items-center justify-center rounded-button text-muted";

export function HeaderBar({ children }: { children: ReactNode }) {
  return <div className="flex min-h-(--header) items-center gap-2 px-2 pt-(--safe-top)">{children}</div>;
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

/**
 * "truncate" also cuts what hangs below the line, such as ូ and ្រ in Khmer. The padding gives that room,
 * and the margin takes the same height away again. Use it wherever one line of text is cut.
 */
export const oneLine = "truncate pb-1.5 -mb-1.5";

export function HeaderTitle({ title, subtitle, centered = true, className = "", ...props }: HeaderTitleProps) {
  return (
    <div {...props} className={`min-w-0 flex-1 ${centered ? "text-center" : ""} ${className}`}>
      {/* "relative" draws it over the line below, so nothing there covers the lowest letters. */}
      <h1 className={`relative min-h-7.5 text-[17px] leading-6 font-semibold ${oneLine}`}>{title}</h1>
      {subtitle && (
        <p className={`flex items-center gap-1.5 text-[13px] leading-5 text-muted ${centered ? "justify-center" : ""}`}>
          {typeof subtitle === "string" ? <span className={oneLine}>{subtitle}</span> : subtitle}
        </p>
      )}
    </div>
  );
}

interface BackLinkProps {
  href: string;
  icon?: "back" | "close";
  /** See ScreenLayout. */
  onBack?: () => boolean;
}

export function BackLink({ href, icon = "back", onBack }: BackLinkProps) {
  return (
    <Link
      href={href}
      {...GO_BACK}
      // Next.js does not open a link whose click was stopped.
      onClick={(event) => {
        if (onBack?.() === false) event.preventDefault();
      }}
      aria-label={icon === "back" ? t("common.back") : t("common.close")}
      className={headerButton}
    >
      {icon === "back" ? <BackIcon /> : <CloseIcon />}
    </Link>
  );
}
