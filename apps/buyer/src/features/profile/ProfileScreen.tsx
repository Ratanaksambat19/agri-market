"use client";

import { useSearchParams } from "next/navigation";
import { Card, oneLine, QueryState } from "@agri/ui";
import { Avatar } from "@/components/Avatar";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";
import { safePath } from "@/lib/safePath";
import { useBuyer } from "@/queries/session";

/** BUYER-9 builds this. */
export function ProfileScreen() {
  const from = safePath(useSearchParams().get("from"));
  const query = useBuyer();
  return (
    <Screen title={t("profile.title")} subtitle={t("app.miniService")} back={from}>
      <QueryState query={query} skeleton={["h-24"]}>
        {(buyer) => (
          <Card className="flex items-center gap-3.5 p-3.5">
            <Avatar buyer={buyer} className="size-16 text-2xl" />
            <h2 className={`min-w-0 text-lg leading-7 font-bold ${oneLine}`}>{buyer.name}</h2>
          </Card>
        )}
      </QueryState>
      <StubNote task="BUYER-9" />
    </Screen>
  );
}
