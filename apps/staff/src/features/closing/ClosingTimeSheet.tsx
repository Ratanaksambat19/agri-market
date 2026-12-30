"use client";

import { useState } from "react";
import { ApiError, type SaleDetail } from "@agri/api";
import { formatTime, useNow } from "@agri/shared";
import { Button, Notice, OptionButtons, Sheet, showToast } from "@agri/ui";
import { ActionButton, Can } from "@/access";
import { t } from "@/lib/i18n";
import { useSetClosingTime } from "@/queries/sales";
import { closingTimes } from "./closingTimes";

const MINUTE = 60_000;

interface Props {
  open: boolean;
  sale: SaleDetail;
  onClose: () => void;
}

export function ClosingTimeSheet({ open, sale, onClose }: Props) {
  return (
    <Can action="sales.setClosing" status={sale.status}>
      <OpenSaleSheet open={open} sale={sale} onClose={onClose} />
    </Can>
  );
}

/** Sends from here and not from inside the sheet, so the answer still shows after someone closes the sheet early. */
function OpenSaleSheet({ open, sale, onClose }: Props) {
  const send = useSetClosingTime(sale);

  const save = (time: string) =>
    send.mutate(time, {
      onSuccess: () => {
        showToast(t("closing.saved", { time }));
        onClose();
      },
      onError: (error) => {
        // The sale is loaded again already, so the closed screen comes by itself.
        if (codeOf(error) !== "INVALID_STATUS") return;
        showToast(t("closing.justClosed"), "warning");
        onClose();
      },
    });

  const close = () => {
    onClose();
    // An old error must not be there when the sheet opens again.
    if (!send.isPending) send.reset();
  };

  return (
    <Sheet open={open} title={t("closing.title")} onClose={close}>
      <ChooseTime sale={sale} saving={send.isPending} error={send.error} onPick={send.reset} onSave={save} onCancel={close} />
    </Sheet>
  );
}

interface ChooseTimeProps {
  sale: SaleDetail;
  saving: boolean;
  error: Error | null;
  onPick: () => void;
  onSave: (time: string) => void;
  onCancel: () => void;
}

/** Starts fresh each time the sheet opens. */
function ChooseTime({ sale, saving, error, onPick, onSave, onCancel }: ChooseTimeProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const times = closingTimes(sale, useNow(MINUTE));
  const present = formatTime(sale.closesAt);
  // While the sheet is open, the picked time can pass, and someone else can change the present one.
  const chosen = picked !== null && times.includes(picked) ? picked : present;
  return (
    <>
      <OptionButtons
        label={t("closing.times")}
        columns={3}
        value={chosen}
        onChange={(time) => {
          setPicked(time);
          // The message was about the time before. While it is sending, the answer must still come.
          if (error) onPick();
        }}
        options={times.map((time) => ({ value: time, label: time }))}
      />
      <p className="text-[15px] text-muted">{times.length > 1 ? t("closing.note") : t("closing.noOther")}</p>
      {error && !saving && <Notice tone="warning">{messageOf(error)}</Notice>}
      <div className="mt-1 flex flex-col gap-2.5">
        <ActionButton
          action="sales.setClosing"
          status={sale.status}
          disabled={chosen === present}
          loading={saving}
          onClick={() => onSave(chosen)}
        >
          {t("closing.save", { time: chosen })}
        </ActionButton>
        <Button variant="secondary" onClick={onCancel}>{t("closing.cancel")}</Button>
      </div>
    </>
  );
}

const codeOf = (error: Error) => (error instanceof ApiError ? error.code : "UNKNOWN");

function messageOf(error: Error): string {
  const code = codeOf(error);
  if (code === "INVALID_INPUT") return t("closing.passed");
  // Only for a moment, while the sheet slides away.
  if (code === "INVALID_STATUS") return t("closing.justClosed");
  return code === "NETWORK" ? t("error.NETWORK") : t("error.UNKNOWN");
}
