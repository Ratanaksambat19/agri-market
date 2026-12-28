"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { DEMO } from "@/features/demo/config";
import { useLongPress } from "@/features/demo/useLongPress";
import { t } from "@/lib/i18n";
import { hasTelegramMenu, isTelegram, showBackButton } from "@/lib/telegram";
import { AppMenu } from "./AppMenu";
import { BackIcon, BoxIcon, CloseIcon } from "./icons";
import { GO_BACK, ScreenTransition } from "./ScreenTransition";
import { Skeleton } from "./Skeleton";
import { TabBar, type Tab } from "./TabBar";
import { useSwipeBack } from "./useSwipeBack";

const iconButton = "flex size-11 items-center justify-center rounded-button text-muted";

interface ScreenProps {
  title: string;
  subtitle: string;
  /** Where the back or close button goes. Leave out for no button. */
  back?: string;
  backIcon?: "back" | "close";
  /** The first screen has no Telegram back button, because Telegram shows its own close button. */
  first?: boolean;
  /** Chat screens look like Telegram and have no menu. */
  variant?: "app" | "chat";
  /** Set on the main screens, which show the bottom tabs. */
  tab?: Tab;
  /** False before sign-in, when the buyer has no profile or messages yet. */
  signedIn?: boolean;
  bottom?: ReactNode;
  /** Stays above the bottom of the content while it scrolls. Position it with "absolute". */
  floating?: ReactNode;
  children: ReactNode;
}

export function Screen({
  title,
  subtitle,
  back,
  backIcon = "back",
  first = false,
  variant = "app",
  tab,
  signedIn = true,
  bottom,
  floating,
  children,
}: ScreenProps) {
  // The first screens have nothing to go back to, except leaving the app.
  const swipeBack = useSwipeBack(first ? undefined : back);
  const router = useRouter();
  const longPress = useLongPress();
  const inTelegram = isTelegram();
  const telegramHeader = hasTelegramMenu();
  const chat = variant === "chat";

  useEffect(() => {
    if (first || !back) return;
    return showBackButton(() => router.push(back, GO_BACK));
  }, [first, back, router]);

  const centered = telegramHeader || !chat;
  const heading = (
    <div
      {...longPress}
      className={`min-w-0 flex-1 touch-manipulation select-none [-webkit-touch-callout:none] ${centered ? "text-center" : ""}`}
    >
      <h1 className="min-h-6 truncate text-[17px] leading-6 font-semibold">{title}</h1>
      <p className={`flex items-center gap-1.5 text-[13px] leading-5 text-muted ${centered ? "justify-center" : ""}`}>
        <span className="truncate">{subtitle}</span>
        {DEMO && (
          <span className="rounded-full bg-neutral-bg px-1.5 text-[11px] leading-4 font-semibold text-neutral">
            {t("demo.label")}
          </span>
        )}
      </p>
    </div>
  );

  return (
    <ScreenTransition>
      <div
        {...swipeBack}
        className={`mx-auto flex max-w-[430px] flex-col ${chat ? "bg-chat" : "bg-page"}`}
        // Outside Telegram its script sets the variable to 100vh, which is too tall on phones.
        style={{ height: inTelegram ? "var(--tg-viewport-stable-height, 100dvh)" : "100dvh" }}
      >
        <header className="box-content h-(--header) shrink-0 border-b border-line bg-white">
          {telegramHeader ? (
            // The side space is for Telegram's own buttons.
            <div className="flex h-full items-center justify-center px-24 pt-(--header-top)">
              {heading}
              {!chat && <AppMenu signedIn={signedIn} />}
            </div>
          ) : (
            <div className="flex h-full items-center gap-2 px-2 pt-(--safe-top)">
              {(!inTelegram || !chat) && (
                <div className="w-11 shrink-0">
                  {back && !inTelegram && !(tab && backIcon === "back") && (
                    <Link
                      href={back}
                      {...GO_BACK}
                      aria-label={backIcon === "back" ? t("common.back") : t("common.close")}
                      className={iconButton}
                    >
                      {backIcon === "back" ? <BackIcon /> : <CloseIcon />}
                    </Link>
                  )}
                </div>
              )}
              {chat && (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                  <BoxIcon className="size-5" />
                </span>
              )}
              {heading}
              {!chat && (
                <div className="w-11 shrink-0">
                  <AppMenu buttonClassName={iconButton} signedIn={signedIn} />
                </div>
              )}
            </div>
          )}
        </header>
        <main
          // Read by useSwipeBack, because a hidden screen reports no scroll position.
          onScroll={(event) => event.currentTarget.setAttribute("data-scroll", String(event.currentTarget.scrollTop))}
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 ${floating ? "pb-22" : bottom || tab ? "pb-4" : "pb-[calc(1rem+var(--safe-bottom))]"} pt-3.5`}>
          {children}
        </main>
        {floating && <div className="relative">{floating}</div>}
        {bottom && (
          <div className="flex flex-col gap-2.5 border-t border-line bg-white px-4 pt-3 pb-[calc(1.25rem+var(--safe-bottom))]">
            {bottom}
          </div>
        )}
        {tab && <TabBar current={tab} />}
      </div>
    </ScreenTransition>
  );
}

/** Shown before the app has mounted. Uses no browser data. */
export function ScreenSkeleton() {
  return (
    <ScreenTransition>
      <div className="mx-auto flex h-dvh max-w-[430px] flex-col bg-page">
        <div className="box-content h-(--header) shrink-0 border-b border-line bg-white" />
        <div className="p-4">
          <Skeleton />
        </div>
      </div>
    </ScreenTransition>
  );
}
