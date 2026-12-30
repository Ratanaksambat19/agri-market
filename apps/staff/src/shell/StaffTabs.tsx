"use client";

import { BoxIcon, ListIcon, TabBar, TruckIcon, UserIcon } from "@agri/ui";
import { useAccess } from "@/access";
import { t } from "@/lib/i18n";

type Tab = "sales" | "items" | "delivery" | "account";

/** The tabs this person can use (SRS 4.5). The first one is their home screen. */
export function useTabs() {
  const { can } = useAccess();
  const tabs: { id: Tab; href: string; label: string; Icon: typeof ListIcon; shown: boolean }[] = [
    { id: "sales", href: "/sales", label: t("tabs.sales"), Icon: ListIcon, shown: can("sales.view") },
    { id: "items", href: "/items", label: t("tabs.items"), Icon: BoxIcon, shown: can("items.view") },
    { id: "delivery", href: "/deliveries", label: t("tabs.delivery"), Icon: TruckIcon, shown: can("delivery.view") },
    { id: "account", href: "/account", label: t("tabs.account"), Icon: UserIcon, shown: true },
  ];
  return tabs.filter(({ shown }) => shown);
}

/** For `tabs` of a ScreenLayout, on the main screens. */
export function StaffTabs({ current }: { current?: Tab }) {
  return <TabBar label={t("tabs.label")} tabs={useTabs()} current={current ?? ""} />;
}
