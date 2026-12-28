import Link from "next/link";
import type { ComponentType } from "react";
import { NO_SLIDE } from "./ScreenTransition";

export interface TabItem {
  id: string;
  href: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}

interface Props {
  /** For screen readers, such as "Main". */
  label: string;
  tabs: TabItem[];
  /** The id of the tab on screen. */
  current: string;
}

/** The bottom tabs. They sit side by side, so switching does not slide. */
export function TabBar({ label, tabs, current }: Props) {
  return (
    <nav aria-label={label} className="flex border-t border-line bg-white pb-(--safe-bottom)">
      {tabs.map(({ id, href, label, Icon }) => (
        <Link
          key={id}
          href={href}
          {...NO_SLIDE}
          aria-current={id === current ? "page" : undefined}
          className="group flex min-h-15 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] leading-5 font-medium text-muted aria-[current=page]:font-semibold aria-[current=page]:text-primary"
        >
          <span className="rounded-full px-4 py-0.5 group-aria-[current=page]:bg-primary-tint">
            <Icon className="size-[22px]" />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
