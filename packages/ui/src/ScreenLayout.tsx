"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { OfflineBar } from "./OfflineBar";
import { BackLink, HeaderBar, HeaderSlot, HeaderTitle } from "./ScreenHeader";
import { ScreenTransition } from "./ScreenTransition";
import { watchKeyboard } from "./useKeyboard";
import { useSwipeBack } from "./useSwipeBack";

type Header =
  | {
      title: string;
      subtitle?: string;
      backIcon?: "back" | "close";
      /** One button on the right, 44 px wide. */
      end?: ReactNode;
      header?: undefined;
    }
  /** Replaces the title and buttons. Then the back button is yours too. */
  | { header: ReactNode; title?: undefined; subtitle?: undefined; backIcon?: undefined; end?: undefined };

type Props = Header & {
  /** Where the back button and a swipe to the right go. Leave out for neither. */
  back?: string;
  /**
   * The back button of the header and the swipe call it first, and stay on the screen when it returns false,
   * such as to ask about unsaved changes. For the phone's own back button, use useBackGuard as well.
   */
  onBack?: () => boolean;
  /** False where the edge of the screen is free for our own swipe. See useSwipeBack. */
  ignoreEdge?: boolean;
  background?: "bg-page" | "bg-chat";
  height?: string;
  /** Buttons that stay below the content. */
  bottom?: ReactNode;
  /** Stays above the bottom of the content while it scrolls. Position it with "absolute". */
  floating?: ReactNode;
  /** A TabBar, on the main screens. */
  tabs?: ReactNode;
  children: ReactNode;
};

/**
 * One phone screen. Only the middle scrolls: the header, bottom buttons and tabs stay still.
 * While the keyboard is open the screen fills only the part above it, without tabs. See useKeyboard.ts.
 */
export function ScreenLayout({
  title,
  subtitle,
  backIcon,
  end,
  header,
  back,
  onBack,
  ignoreEdge,
  background = "bg-page",
  height = "100dvh",
  bottom,
  floating,
  tabs,
  children,
}: Props) {
  const swipeBack = useSwipeBack(back, ignoreEdge, onBack);
  useEffect(() => watchKeyboard(), []);
  const content = useRef<HTMLElement>(null);
  // Runs each time a kept screen comes back. React may have moved it in the page by then, which scrolls it to the top.
  useLayoutEffect(() => {
    if (content.current) content.current.scrollTop = Number(content.current.dataset.scroll ?? 0);
  }, []);
  const bar = useRef<HTMLDivElement>(null);
  const hasFloating = Boolean(floating);
  // Toast stands above whatever is at the bottom. Only the screen that shows has a running effect, so it sets this.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ target }]) => {
      document.documentElement.style.setProperty("--bottom-bar", `calc(${(target as HTMLElement).offsetHeight}px + ${hasFloating ? "4.75rem" : "0px"})`);
    });
    if (bar.current) observer.observe(bar.current);
    return () => observer.disconnect();
  }, [hasFloating]);
  return (
    <ScreenTransition>
      <div
        {...swipeBack}
        // The keyboard covers the phone's own bar at the bottom, so that needs no space then.
        className={`mx-auto flex max-w-[430px] flex-col in-data-keyboard:[--safe-bottom:0px] ${background}`}
        style={{ height: `min(${height}, var(--visible-height, ${height}))`, marginTop: "var(--visible-top, 0px)" }}
      >
        <header className="box-content min-h-(--header) shrink-0 border-b border-line bg-white">
          {header ?? (
            <HeaderBar>
              <HeaderSlot>{back && <BackLink href={back} icon={backIcon} onBack={onBack} />}</HeaderSlot>
              <HeaderTitle title={title ?? ""} subtitle={subtitle} />
              <HeaderSlot>{end}</HeaderSlot>
            </HeaderBar>
          )}
        </header>
        {/* Takes no room while the phone is online. */}
        <OfflineBar />
        <main
          ref={content}
          // Read above and by useSwipeBack, because a hidden screen reports no scroll position.
          onScroll={(event) => event.currentTarget.setAttribute("data-scroll", String(event.currentTarget.scrollTop))}
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 ${floating ? "pb-22" : bottom || tabs ? "pb-4" : "pb-[calc(1rem+var(--safe-bottom))]"} pt-3.5`}>
          {children}
        </main>
        {floating && <div className="relative">{floating}</div>}
        <div ref={bar} className="shrink-0">
          {bottom && (
            <div className="flex flex-col gap-2.5 border-t border-line bg-white px-4 pt-3 pb-[calc(1.25rem+var(--safe-bottom))]">
              {bottom}
            </div>
          )}
          {tabs && <div className="in-data-keyboard:hidden">{tabs}</div>}
        </div>
      </div>
    </ScreenTransition>
  );
}
