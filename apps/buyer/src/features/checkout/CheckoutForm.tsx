"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ApiError, type BasketChange } from "@agri/api";
import { formatRiel } from "@agri/shared";
import { Card, GO_BACK, Notice, TextField } from "@agri/ui";
import { ActionButton, ActionLink } from "@/access";
import { ScreenBottom } from "@/components/ScreenBottom";
import { applyChanges, clear, toOrderInput, type BasketGroup } from "@/features/basket/store";
import { t } from "@/lib/i18n";
import { usePlaceOrder } from "@/queries/orders";
import type { PlacedOrder } from "@/queries/placeOrder";
import { useBuyer, useDropoffPoints, useSaveBuyer } from "@/queries/session";
import { compactPhone, isPhone, showPhone } from "./phone";
import { PickupPoints } from "./PickupPoints";
import { WalletIcon } from "./WalletIcon";

interface Props {
  groups: BasketGroup[];
  /** Call it with true while the order is being sent, and with false after. It locks the goods. */
  onSending: (sending: boolean) => void;
}

/** As long as a first and last name in Telegram can be together. */
const LONGEST_NAME = 128;

/** Why there is no order yet. "phone" stands at the field, the others above the button. */
type Problem = "network" | "wait" | "refused" | "phone";

export function CheckoutForm({ groups, onSending }: Props) {
  const router = useRouter();
  const { data: buyer } = useBuyer();
  const points = useDropoffPoints();
  const savePoint = useSaveBuyer();
  const saveName = useSaveBuyer();
  const savePhone = useSaveBuyer();
  const placeOrder = usePlaceOrder();

  // Null means what the profile has. After saving it is null again, so a later change in the profile shows here too.
  const [chosenPoint, setChosenPoint] = useState<string | null>(null);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [typedPhone, setTypedPhone] = useState<string | null>(null);
  /** The fields that may show an error: not before the buyer had a chance to fill them in. */
  const [checked, setChecked] = useState({ point: false, name: false, phone: false });
  const [problem, setProblem] = useState<Problem | null>(null);
  const [opening, setOpening] = useState(false);
  const pointBox = useRef<HTMLDivElement>(null);
  const nameField = useRef<HTMLElement>(null);
  const phoneField = useRef<HTMLElement>(null);

  // A point can be gone since the profile was saved. Then the buyer chooses again.
  const point = points.data?.find(({ id }) => id === (chosenPoint ?? buyer?.defaultPointId));
  // First the name from Telegram. The staff call it out at the counter.
  const name = typedName ?? buyer?.name ?? "";
  const phone = typedPhone ?? buyer?.phone ?? "";
  const phoneIsWrong = !isPhone(phone) || problem === "phone";

  // What the button says is what is sent: the goods on screen, without those of a closed sale.
  const orderable = groups.filter(({ sale }) => sale.isOpen);
  const total = orderable.reduce((sum, { amount }) => sum + amount, 0);
  const busy = placeOrder.isPending || opening;
  // After a lost answer there may be an order. Its goods stay as they were sent, or they would look sold out.
  const locked = busy || problem === "network";

  const tell = useEffectEvent((sending: boolean) => onSending(sending));
  useEffect(() => {
    tell(locked);
  }, [locked]);

  // The next page takes a moment. The basket is emptied when this one goes, or "Your basket is empty" would flash.
  const isPlaced = useRef(false);
  useEffect(
    () => () => {
      if (isPlaced.current) clear();
      isPlaced.current = false;
      setOpening(false);
      setProblem(null);
      tell(false);
    },
    [],
  );

  function choosePoint(id: string) {
    setChosenPoint(id);
    savePoint.mutate({ defaultPointId: id }, { onSuccess: () => setChosenPoint((now) => (now === id ? null : now)) });
  }

  function leaveName() {
    if (typedName === null) return;
    const sent = typedName.trim();
    setChecked((before) => ({ ...before, name: true }));
    if (sent === "") return;
    // A server that does not keep the name gives the old one back. Then what the buyer typed stays on screen.
    saveName.mutate({ name: sent }, {
      onSuccess: (saved) => saved.name === sent && setTypedName((now) => (now === typedName ? null : now)),
    });
  }

  function leavePhone() {
    if (typedPhone === null) return;
    if (typedPhone.trim() !== "") setChecked((before) => ({ ...before, phone: true }));
    if (!isPhone(typedPhone)) return;
    savePhone.mutate(
      { phone: compactPhone(typedPhone) },
      { onSuccess: () => setTypedPhone((now) => (now === typedPhone ? null : now)) },
    );
  }

  function order() {
    setChecked({ point: true, name: true, phone: true });
    if (!point) return goTo(pointBox.current, pointBox.current?.querySelector("input"));
    if (name.trim() === "") return goTo(nameField.current, nameField.current);
    if (!isPhone(phone)) return goTo(phoneField.current, phoneField.current);
    const goods = orderable.map(({ sale, lines }) => [sale.number, Object.fromEntries(lines.map(({ item, kg }) => [item.id, kg]))]);
    setProblem(null);
    // An iPhone does not leave the field when the button is tapped. The order does not wait for the name.
    if (!saveName.isPending) leaveName();
    placeOrder.mutate(toOrderInput(Object.fromEntries(goods), point.id, compactPhone(phone)), { onSuccess: open, onError: explain });
  }

  function open(placed: PlacedOrder) {
    isPlaced.current = true;
    setOpening(true);
    // The order's own page tells what an earlier press did. There it stays until the buyer has read it.
    const earlier = placed.placedEarlier ? `&earlier=${placed.notAsSent.join(".")}` : "";
    router.replace(`/orders/${placed.number}?placed=1${earlier}`);
  }

  /** Never sends again by itself. The buyer looks at what changed, and presses Order again. */
  function explain(error: Error) {
    const { code, details } = error instanceof ApiError ? error : {};
    const { changes, fields } = Object(details) as { changes?: BasketChange[]; fields?: string[] };
    if (code === "BASKET_CHANGED" && Array.isArray(changes) && changes.length > 0) return applyChanges(changes);
    if (code === "NETWORK") return setProblem("network");
    if (code === "TOO_MANY_REQUESTS") return setProblem("wait");
    if (code === "INVALID_INPUT" && Array.isArray(fields) && fields.includes("phone")) {
      setProblem("phone");
      // The fields are locked until the next drawing.
      return void setTimeout(() => goTo(phoneField.current, phoneField.current));
    }
    setProblem("refused");
  }

  const addMore = (
    <ActionLink action="sales.view" href="/sales" {...GO_BACK} variant="secondary">{t("basketGoods.addMore")}</ActionLink>
  );
  // Every sale has closed. A form would ask for things that nobody needs.
  if (orderable.length === 0) return <ScreenBottom>{addMore}</ScreenBottom>;

  return (
    <section className="mt-4">
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
        <PickupPoints
          ref={pointBox}
          label={t("checkout.where")}
          points={points}
          chosen={point}
          onChoose={choosePoint}
          error={checked.point && points.data && !point ? t("checkout.pointError") : undefined}
        />
        <Card className="flex items-center gap-3.5 p-3.5">
          <WalletIcon />
          <div className="min-w-0 break-words">
            <p className="font-semibold">{t("checkout.pay")}</p>
            <p className="text-sm/normal text-muted">{t("checkout.payHow")}</p>
          </div>
        </Card>
        {/* TextField has no onBlur of its own. */}
        <div onBlur={leaveName}>
          <TextField
            ref={nameField}
            label={t("checkout.name")}
            value={name}
            onChange={(text) => setTypedName(text.slice(0, LONGEST_NAME))}
            error={checked.name && name.trim() === "" ? t("checkout.nameError") : undefined}
          />
        </div>
        <div onBlur={leavePhone}>
          <TextField
            ref={phoneField}
            type="tel"
            label={t("checkout.phone")}
            value={typedPhone ?? showPhone(phone)}
            onChange={(text) => {
              setTypedPhone(text);
              if (problem === "phone") setProblem(null);
            }}
            error={checked.phone && phoneIsWrong ? t("checkout.phoneError") : undefined}
          />
        </div>
      </fieldset>
      {buyer && !buyer.canMessage && <p className="mt-3 text-sm/normal text-muted">{t("checkout.noMessage")}</p>}
      <ScreenBottom>
        {/* Next to the button that did not work, wherever the buyer has scrolled to. */}
        {problem && problem !== "phone" && <Notice tone="warning"><p>{problemText(problem)}</p></Notice>}
        <ActionButton action="order.place" loading={busy} onClick={order}>{t("checkout.order", { total: formatRiel(total) })}</ActionButton>
        {!busy && addMore}
      </ScreenBottom>
    </section>
  );
}

/** Shows the whole field with its error, and puts the cursor in it. In the tap itself, or an iPhone opens no keyboard. */
function goTo(box: HTMLElement | null, field: HTMLElement | null | undefined) {
  field?.focus({ preventScroll: true });
  box?.scrollIntoView({ block: "center" });
}

function problemText(problem: Exclude<Problem, "phone">): string {
  if (problem === "network") return t("checkout.network");
  return problem === "wait" ? t("checkout.wait") : t("checkout.refused");
}
