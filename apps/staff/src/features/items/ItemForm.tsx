"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { ApiError, type Item, type ItemChange, type Photo } from "@agri/api";
import { safePath } from "@agri/shared";
import { Button, ConfirmSheet, GO_BACK, Notice, NumberField, ScreenLayout, showToast, TextField, useBackGuard } from "@agri/ui";
import { ActionButton, Can } from "@/access";
import { t } from "@/lib/i18n";
import { itemName } from "@/lib/itemName";
import { useCreateItem, useSaveItem } from "@/queries/items";
import { ItemCode, PriceNote, ShowInList } from "./ItemFormParts";
import { ItemFormPhoto, type PhotoState } from "./ItemFormPhoto";

/** Without an item it is a new one. */
export function ItemForm({ item }: { item?: Item }) {
  const [{ round, isNext }, setForm] = useState({ round: 0, isNext: false });
  // Next.js keeps a screen that was left. Coming back to it starts again, without the old text or errors.
  useLayoutEffect(() => () => setForm(({ round }) => ({ round: round + 1, isNext: false })), []);
  return <Form key={round} item={item} isNext={isNext} onNext={() => setForm({ round: round + 1, isNext: true })} />;
}

interface Values {
  nameKm: string;
  nameEn: string;
  pricePerKg: number | null;
  usualKg: number | null;
  shown: boolean;
}

/** What happens after saving: back to the page before, or the next new item. */
type After = "leave" | "next";

/** The server takes no longer names. */
const LONGEST_NAME = 100;

const valuesOf = (item?: Item): Values => ({
  nameKm: item?.nameKm ?? "",
  nameEn: item?.nameEn ?? "",
  pricePerKg: item?.pricePerKg ?? null,
  usualKg: item?.usualKg ?? null,
  shown: !item?.hidden,
});

function errorsOf({ nameKm, nameEn, pricePerKg, usualKg }: Values) {
  const tooLong = (name: string) => (name.trim().length > LONGEST_NAME ? t("itemForm.tooLong") : undefined);
  return {
    nameKm: nameKm.trim() ? tooLong(nameKm) : t("itemForm.needName"),
    nameEn: tooLong(nameEn),
    pricePerKg: pricePerKg ? undefined : t("itemForm.needNumber"),
    usualKg: usualKg ? undefined : t("itemForm.needNumber"),
  };
}

function Form({ item, isNext, onNext }: { item?: Item; isNext: boolean; onNext: () => void }) {
  const router = useRouter();
  const back = safePath(useSearchParams().get("return"), ["/items", "/sales"]);
  const create = useCreateItem();
  const change = useSaveItem(item?.id ?? "");

  // Only what the person changed, so the rest follows the item.
  const [changes, setChanges] = useState<Partial<Values>>({});
  const [photo, setPhoto] = useState<Photo>();
  const [photoState, setPhotoState] = useState<PhotoState>("ready");
  /** How often the person tried to save. Errors show from the first time. */
  const [tries, setTries] = useState(0);
  const [after, setAfter] = useState<After>("leave");
  /** Saving waits for the photo. */
  const [isWaiting, setWaiting] = useState(false);
  const [isAsking, setAsking] = useState(false);
  const [isLeaving, setLeaving] = useState(false);

  const start = valuesOf(item);
  const values = { ...start, ...changes };
  const errors: Partial<ReturnType<typeof errorsOf>> = tries > 0 ? errorsOf(values) : {};
  const set = <K extends keyof Values>(field: K) => (value: Values[K]) => setChanges((all) => ({ ...all, [field]: value }));

  const isSending = create.isPending || change.isPending || isLeaving;
  const isChanged = (Object.keys(start) as (keyof Values)[]).some((field) => values[field] !== start[field]);
  const isDirty = isChanged || photo !== undefined || photoState === "busy";

  const fields = useRef<HTMLDivElement>(null);
  const firstField = useRef<HTMLElement>(null);
  useEffect(() => {
    if (tries > 0) fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [tries]);
  useEffect(() => {
    if (isNext) firstField.current?.focus();
  }, [isNext]);

  /** False stays here. Nobody can leave while it is being saved, because only this screen says how that went. */
  function mayLeave() {
    if (isLeaving || !(isDirty || isSending)) return true;
    if (!isSending) {
      setWaiting(false);
      setAsking(true);
    }
    return false;
  }
  useBackGuard((isDirty || isSending) && !isLeaving, mayLeave);

  function leave() {
    setAsking(false);
    setLeaving(true);
    router.replace(back, GO_BACK);
  }

  function save(after: After) {
    setTries(tries + 1);
    setAfter(after);
    const isWrong = Object.values(errorsOf(values)).some(Boolean);
    setWaiting(!isWrong && photoState === "busy");
    if (isWrong || photoState === "busy") return;

    const { nameKm, nameEn, pricePerKg, usualKg, shown } = values;
    const input = {
      nameKm: nameKm.trim(),
      nameEn: nameEn.trim() || null,
      pricePerKg: pricePerKg!,
      usualKg: usualKg!,
      ...(photo && { photoKey: photo.photoKey }),
    };
    const answer = {
      onSuccess: (saved: Item) => {
        const name = itemName(saved);
        if (photoState === "failed") showToast(t("itemForm.savedNoPhoto", { name }), "warning");
        else showToast(t("itemForm.saved", { name }));
        if (after === "next") onNext();
        else leave();
      },
    };
    if (!item) return create.mutate(input, answer);
    const changed = Object.entries({ ...input, hidden: !shown }).filter(([field, value]) => item[field as keyof Item] !== value);
    if (changed.length === 0) return leave();
    change.mutate(Object.fromEntries(changed) as ItemChange, answer);
  }

  const goOn = useEffectEvent(() => {
    // When the photo failed, the person decides: try it again, or save without it.
    if (photoState === "ready") save(after);
    else setWaiting(false);
  });
  useEffect(() => {
    if (!isWaiting || photoState === "busy") return;
    const timer = setTimeout(goOn);
    return () => clearTimeout(timer);
  }, [isWaiting, photoState]);

  const error = create.error ?? change.error;
  const isBusy = isSending || isWaiting;
  const saveButton = (does: After) => ({ disabled: isBusy, loading: isBusy && after === does, onClick: () => save(does) });

  return (
    <ScreenLayout
      title={item ? t("itemForm.titleEdit") : t("itemForm.titleNew")}
      back={back}
      onBack={mayLeave}
      bottom={
        <>
          {error && !isBusy && (
            <Notice tone="warning">{t(error instanceof ApiError && error.code === "NETWORK" ? "error.NETWORK" : "error.UNKNOWN")}</Notice>
          )}
          {item ? (
            <ActionButton action="items.edit" {...saveButton("leave")}>{t("itemForm.save")}</ActionButton>
          ) : (
            <>
              <ActionButton action="items.create" {...saveButton("leave")}>{t("itemForm.saveNew")}</ActionButton>
              <ActionButton action="items.create" variant="secondary" {...saveButton("next")}>{t("itemForm.saveAndAdd")}</ActionButton>
            </>
          )}
        </>
      }
    >
      <div ref={fields} className="flex flex-col gap-3.5">
        <Can action="items.uploadPhoto">
          <ItemFormPhoto
            photoUrl={photo?.photoUrl ?? item?.photoUrl ?? null}
            state={photoState}
            onState={setPhotoState}
            onPhoto={setPhoto}
            disabled={isSending}
          />
        </Can>
        <TextField
          ref={firstField}
          label={t("itemForm.nameKm")}
          placeholder={t("itemForm.nameKmExample")}
          value={values.nameKm}
          onChange={set("nameKm")}
          error={errors.nameKm}
        />
        <TextField
          label={t("itemForm.nameEn")}
          placeholder={t("itemForm.nameEnExample")}
          value={values.nameEn}
          onChange={set("nameEn")}
          error={errors.nameEn}
        />
        <div className="grid grid-cols-2 items-start gap-3">
          <NumberField label={t("itemForm.price")} value={values.pricePerKg} onChange={set("pricePerKg")} error={errors.pricePerKg} />
          <NumberField label={t("itemForm.usual")} value={values.usualKg} onChange={set("usualKg")} error={errors.usualKg} />
        </div>
        <ItemCode code={item?.code} />
        {item && (
          <>
            <ShowInList checked={values.shown} onChange={set("shown")} />
            <PriceNote />
          </>
        )}
      </div>
      <ConfirmSheet
        open={isAsking}
        title={t("itemForm.leaveTitle")}
        onClose={() => setAsking(false)}
        confirm={<Button onClick={leave}>{t("itemForm.leave")}</Button>}
        cancelLabel={t("itemForm.stay")}
      >
        <p>{t("itemForm.leaveText")}</p>
      </ConfirmSheet>
    </ScreenLayout>
  );
}
