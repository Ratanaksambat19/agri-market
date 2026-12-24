import Link from "next/link";
import { copy } from "@/lib/copy";
import { BasketIcon, ListIcon } from "./icons";
import { NO_SLIDE } from "./ScreenTransition";

export type Tab = "sales" | "orders";

/** The bottom tabs. They sit side by side, so switching does not slide. */
export function TabBar({ current }: { current: Tab }) {
  const tabs = [
    { tab: "sales", href: "/sales", label: copy.tabs.sales, Icon: BasketIcon },
    { tab: "orders", href: "/orders", label: copy.tabs.orders, Icon: ListIcon },
  ];
  return (
    <nav aria-label={copy.tabs.label} className="flex border-t border-line bg-white pb-(--safe-bottom)">
      {tabs.map(({ tab, href, label, Icon }) => (
        <Link
          key={tab}
          href={href}
          {...NO_SLIDE}
          aria-current={tab === current ? "page" : undefined}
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
