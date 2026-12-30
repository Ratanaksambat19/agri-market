"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ComponentProps, type FormEvent } from "react";
import { Notice, NumberField, Sheet, type QrScanner } from "@agri/ui";
import { ActionButton, Can } from "@/access";
import { t } from "@/lib/i18n";
import { useScan } from "@/queries/pickup";
import { Camera } from "./Camera";
import { scanMessage } from "./scanMessage";

interface Props {
  open: boolean;
  pointId: string;
  onClose: () => void;
}

/** Finds the order of a buyer, by the code on their phone or by its number. Then the handover screen opens. */
export function ScanSheet({ open, pointId, onClose }: Props) {
  return (
    <Can action="pickup.scan" pointId={pointId}>
      <Sheet open={open} title={t("scan.title")} onClose={onClose}>
        <FindOrder pointId={pointId} onClose={onClose} />
      </Sheet>
    </Can>
  );
}

type CameraProblem = Parameters<ComponentProps<typeof QrScanner>["onProblem"]>[0];

/** Starts fresh each time the sheet opens. When it closes, the camera goes off and a late answer opens nothing. */
function FindOrder({ pointId, onClose }: Omit<Props, "open">) {
  const router = useRouter();
  const scan = useScan(pointId);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const [typed, setTyped] = useState<number | null>(null);
  const field = useRef<HTMLElement>(null);

  function openOrder(orderNumber: string) {
    const address = `/handover/${pointId}/${orderNumber}`;
    onClose();
    // The handover screen has this sheet too, and its own order can be scanned again.
    if (window.location.pathname !== address) router.push(address);
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // Order numbers have at least four digits. The handover screen says so when there is no such order.
    if (typed !== null) openOrder(String(typed).padStart(4, "0"));
  };

  function onProblem(next: CameraProblem) {
    setProblem(next);
    // Typing is all that is left. On a computer this is the usual way.
    field.current?.focus();
  }

  function scanAgain() {
    setProblem(null);
    scan.reset();
  }

  const isDone = problem !== null || scan.isError;
  return (
    <>
      {isDone ? (
        <>
          <Result problem={problem} error={scan.error} />
          <ActionButton action="pickup.scan" pointId={pointId} variant={problem ? "secondary" : "primary"} onClick={scanAgain}>
            {t("scan.again")}
          </ActionButton>
        </>
      ) : (
        <Camera
          checking={scan.isPending}
          onCode={(code) => scan.mutate(code, { onSuccess: ({ orderNumber }) => openOrder(orderNumber) })}
          onProblem={onProblem}
        />
      )}
      <form onSubmit={submit} className="flex items-end gap-2.5">
        <div className="min-w-0 flex-1">
          <NumberField plain ref={field} label={t("scan.type")} value={typed} onChange={setTyped} />
        </div>
        <div className="shrink-0">
          <ActionButton action="pickup.scan" pointId={pointId} type="submit" disabled={typed === null}>{t("scan.open")}</ActionButton>
        </div>
      </form>
    </>
  );
}

function Result({ problem, error }: { problem: CameraProblem | null; error: Error | null }) {
  if (error) return <Notice tone="warning">{scanMessage(error)}</Notice>;
  if (problem === "denied") return <Notice tone="warning">{t("pickupResult.CAMERA_NOT_ALLOWED")}</Notice>;
  // Nothing is wrong with a computer without a camera.
  return <Notice tone="info">{t("scan.noCamera")}</Notice>;
}
