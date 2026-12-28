"use client";

import { BasketIcon, BoxIcon, ListIcon, TabBar, UserIcon } from "@agri/ui";
import { useAccess } from "@/access";
import { t } from "@/lib/i18n";

type Tab = "sales" | "items" | "delivery" | "account";

/** The tabs this person can use (SRS 4.5). The first one is their home screen. */
export function useTabs() {
  const { can } = useAccess();
  const tabs: { id: Tab; href: string; label: string; Icon: typeof BasketIcon; shown: boolean }[] = [
    { id: "sales", href: "/sales", label: t("tabs.sales"), Icon: BasketIcon, shown: can("sales.view") },
    { id: "items", href: "/items", label: t("tabs.items"), Icon: ListIcon, shown: can("items.view") },
    { id: "delivery", href: "/deliveries", label: t("tabs.delivery"), Icon: BoxIcon, shown: can("delivery.view") },
    { id: "account", href: "/account", label: t("tabs.account"), Icon: UserIcon, shown: true },
  ];
  return tabs.filter(({ shown }) => shown);
}

/** For `tabs` of a ScreenLayout, on the main screens. */
export function StaffTabs({ current }: { current?: Tab }) {
  return <TabBar label={t("tabs.label")} tabs={useTabs()} current={current ?? ""} />;
}
