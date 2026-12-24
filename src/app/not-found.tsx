"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { ButtonLink } from "@/components/Button";
import { AlertIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { Screen } from "@/components/Screen";
import { copy } from "@/lib/copy";

export default function NotFound() {
  return (
    <Screen title={copy.appName} subtitle={copy.miniService} back="/sales">
      <Message icon={<AlertIcon className="size-12" />} title={copy.error.pageNotFound} text={copy.error.notFoundText}>
        <ButtonLink href="/sales" {...GO_BACK}>{copy.sale.seeAll}</ButtonLink>
      </Message>
    </Screen>
  );
}
