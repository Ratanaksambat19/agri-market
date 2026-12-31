"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import {
  BackLink,
  BasketIcon,
  BoxIcon,
  GO_BACK,
  headerButton,
  HeaderBar,
  HeaderSlot,
  HeaderTitle,
  ListIcon,
  oneLine,
  ScreenLayout,
  ScreenTransition,
  Skeleton,
  TabBar,
} from "@agri/ui";
import { useLongPress } from "@/features/demo/useLongPress";
import { AppMenu } from "@/features/menu/AppMenu";
import { t } from "@/lib/i18n";
import { hasTelegramMenu, isTelegram, showBackButton } from "@/lib/telegram";
import { BottomContext } from "./ScreenBottom";

type Tab = "sales" | "orders";

interface ScreenProps {
  title: string;
  subtitle?: string;
  /** Where the back or close button goes. Leave out for no button. */
  back?: string;
  /** Called first by every way back, Telegram's button too. After false the buyer stays. See ScreenLayout. */
  onBack?: () => boolean;
  backIcon?: "back" | "close";
  /** The first screen has no Telegram back button, because Telegram shows its own close button. */
  first?: boolean;
  /** Chat screens look like Telegram and have no menu. */
  variant?: "app" | "chat";
  /** Set on the main screens, which show the bottom tabs. */
  tab?: Tab;
  /** Buttons that stay below the content. A component inside the content uses ScreenBottom. */
  bottom?: ReactNode;
  /** Stays above the bottom of the content while it scrolls. Position it with "absolute". */
  floating?: ReactNode;
  children: ReactNode;
}

export function Screen({
  title,
  subtitle,
  back,
  onBack,
  backIcon = "back",
  first = false,
  variant = "app",
  tab,
  bottom,
  floating,
  children,
}: ScreenProps) {
  const router = useRouter();
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [used, setUsed] = useState(false);
  const fromContent = useMemo(() => ({ box, setUsed }), [box]);
  const longPress = useLongPress();
  const inTelegram = isTelegram();
  const telegramHeader = hasTelegramMenu();
  const chat = variant === "chat";
  const tabs = [
    { id: "sales", href: "/sales", label: t("tabs.sales"), Icon: BasketIcon },
    { id: "orders", href: "/orders", label: t("tabs.orders"), Icon: ListIcon },
  ];

  const mayGoBack = useEffectEvent(() => onBack?.() !== false);

  useEffect(() => {
    if (first || !back) return;
    return showBackButton(() => {
      if (mayGoBack()) router.push(back, GO_BACK);
    });
  }, [first, back, router]);

  const heading = (
    <HeaderTitle
      {...longPress}
      title={title}
      subtitle={
        <>
          <span className={oneLine}>{subtitle}</span>
          {process.env.NEXT_PUBLIC_DEMO === "true" && (
            <span className="rounded-full bg-neutral-bg px-1.5 text-[11px] leading-4 font-semibold text-neutral">
              {t("demo.label")}
            </span>
          )}
        </>
      }
      centered={telegramHeader || !chat}
      className="touch-manipulation select-none [-webkit-touch-callout:none]"
    />
  );

  const header = telegramHeader ? (
    // The side space is for Telegram's own buttons.
    <div className="flex min-h-(--header) items-center justify-center px-24 pt-(--header-top)">
      {heading}
      {!chat && <AppMenu />}
    </div>
  ) : (
    <HeaderBar>
      {(!inTelegram || !chat) && (
        <HeaderSlot>
          {back && !inTelegram && !(tab && backIcon === "back") && <BackLink href={back} icon={backIcon} onBack={onBack} />}
        </HeaderSlot>
      )}
      {chat && (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
          <BoxIcon className="size-5" />
        </span>
      )}
      {heading}
      {!chat && (
        <HeaderSlot>
          <AppMenu buttonClassName={headerButton} />
        </HeaderSlot>
      )}
    </HeaderBar>
  );

  return (
    <ScreenLayout
      header={header}
      // The first screens have nothing to go back to, except leaving the app.
      back={first ? undefined : back}
      onBack={onBack}
      // Browsers use swipes from the edge for their own back. Telegram does not.
      ignoreEdge={!inTelegram}
      background={chat ? "bg-chat" : "bg-page"}
      // Outside Telegram its script sets the variable to 100vh, which is too tall on phones.
      height={inTelegram ? "var(--tg-viewport-stable-height, 100dvh)" : "100dvh"}
      bottom={bottom || (used && <div ref={setBox} className="contents" />)}
      floating={floating}
      tabs={tab && <TabBar label={t("tabs.label")} tabs={tabs} current={tab} />}
    >
      <BottomContext value={fromContent}>{children}</BottomContext>
    </ScreenLayout>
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
