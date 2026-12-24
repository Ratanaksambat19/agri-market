"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { PhoneField, PointField } from "@/features/basket/ContactFields";
import { useBasket } from "@/features/basket/store";
import { useBuyer } from "@/lib/api/hooks";
import { copy } from "@/lib/copy";
import { isValidPhone } from "@/lib/format";
import { safePath } from "@/lib/safePath";

export function ProfileScreen() {
  const from = safePath(useSearchParams().get("from"));
  const buyer = useBuyer().data;
  const phone = useBasket((state) => state.phone);
  const [leftPhone, setLeftPhone] = useState(false);

  return (
    <Screen title={copy.profile.title} subtitle={copy.miniService} back={from}>
      {buyer && (
        <Card className="flex items-center gap-3.5 p-3.5">
          <Avatar buyer={buyer} className="size-16 text-2xl" />
          <div className="min-w-0">
            <h2 className="truncate text-lg leading-7 font-bold">{buyer.name}</h2>
            {buyer.username && <p className="truncate text-[15px] text-muted">@{buyer.username}</p>}
            <p className="text-sm leading-5 text-muted">{copy.profile.fromTelegram}</p>
          </div>
        </Card>
      )}
      <PhoneField error={leftPhone && phone !== "" && !isValidPhone(phone)} onBlur={() => setLeftPhone(true)} />
      <PointField label={copy.profile.defaultPoint} />
      <p className="mt-3 text-sm leading-5 text-muted">{copy.profile.saved}</p>
    </Screen>
  );
}
