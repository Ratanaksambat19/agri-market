"use client";

import { Button, ButtonLink } from "@/components/Button";
import { ChatIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { QueryState } from "@/components/QueryState";
import { RichText } from "@/components/RichText";
import { Screen } from "@/components/Screen";
import { showToast } from "@/components/Toast";
import type { BotMessage } from "@/lib/api/mock";
import { copy } from "@/lib/copy";
import { formatKg, formatWeekdayTime } from "@/lib/format";
import { useBotMessages } from "./hooks";
import { ScrollToEnd } from "./ScrollToEnd";

export function BotScreen() {
  const messages = useBotMessages();
  return (
    <Screen title={copy.bot.name} subtitle={copy.bot.subtitle} variant="chat" back="/orders">
      <QueryState query={messages} skeleton={["h-24", "h-78"]}>
        {(data) =>
          data.length === 0 ? (
            <Message icon={<ChatIcon className="size-14" />} title={copy.bot.emptyTitle} text={copy.bot.emptyText} />
          ) : (
            <div role="log" className="mr-9 flex flex-col gap-2.5">
              {data.map((message) =>
                message.type === "paid" ? (
                  <Bubble key={message.id} message={message}>
                    <p>{copy.bot.paid(message.order.number)}</p>
                  </Bubble>
                ) : (
                  <Ready key={message.id} message={message} />
                ),
              )}
              <ScrollToEnd count={data.length} />
            </div>
          )
        }
      </QueryState>
    </Screen>
  );
}

function Bubble({ message, children }: { message: BotMessage; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-3.5 leading-[22px]">
      {children}
      <p className="mt-1 text-right text-[13px] text-muted">{formatWeekdayTime(message.sentAt)}</p>
    </div>
  );
}

function Ready({ message }: { message: BotMessage }) {
  const { order, buyerName } = message;
  return (
    <>
      <Bubble message={message}>
        <h2 className="mb-2 text-lg leading-6 font-bold">{copy.bot.readyTitle}</h2>
        <p>
          <RichText text={copy.bot.ready(buyerName, order.number, order.saleName, order.dropoffPoint.number)} />
        </p>
        <p className="mt-2.5 text-[15px] leading-[21px] text-muted">
          {order.dropoffPoint.address}
          <br />
          {order.dropoffPoint.hours}
        </p>
        <ul className="my-2.5 text-[15px] leading-[21px]">
          {order.items.map((item) => (
            <li key={item.productId}>{copy.bot.item(item.name, formatKg(item.kg))}</li>
          ))}
        </ul>
        <p>{copy.bot.showCodeToStaff}</p>
      </Bubble>
      {order.status === "ready_for_pickup" && (
        <>
          <ButtonLink href={`/orders/${order.number}/pickup`}>{copy.bot.showCode}</ButtonLink>
          <Button variant="secondary" onClick={() => showToast(copy.mapsLater)}>{copy.openInMaps}</Button>
        </>
      )}
    </>
  );
}
