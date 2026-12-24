import { ButtonLink } from "@/components/Button";
import { AlertIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { Screen } from "@/components/Screen";
import { copy } from "@/lib/copy";

export default function NotFound() {
  return (
    <Screen title={copy.appName} subtitle={copy.miniService} back="/sales">
      <Message icon={<AlertIcon className="size-12" />} title={copy.error.pageNotFound} text={copy.error.notFoundText}>
        <ButtonLink href="/sales">{copy.sale.seeAll}</ButtonLink>
      </Message>
    </Screen>
  );
}
