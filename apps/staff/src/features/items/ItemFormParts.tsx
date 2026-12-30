import { Card, InfoIcon } from "@agri/ui";
import { t } from "@/lib/i18n";

const greyBox = "rounded-button bg-neutral-bg px-3.5 py-3";

/** The server makes the code, so a new item has none yet. */
export function ItemCode({ code }: { code?: string }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-3 ${greyBox}`}>
      <span className="text-sm/normal font-semibold">{t("itemForm.code")}</span>
      {code ? (
        <span className="text-[17px] leading-6 font-bold">{code}</span>
      ) : (
        <span className="text-sm/normal text-muted">{t("itemForm.codeAuto")}</span>
      )}
    </div>
  );
}

export function ShowInList({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Card className="">
      <label className="flex cursor-pointer items-center gap-3 p-3.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="size-6 shrink-0 accent-primary"
        />
        <span className="min-w-0 break-words">
          <span className="block font-semibold">{t("itemForm.show")}</span>
          <span className="block text-sm/normal text-muted">{t("itemForm.showHelp")}</span>
        </span>
      </label>
    </Card>
  );
}

export function PriceNote() {
  return (
    <p className={`flex gap-2.5 text-sm/normal text-neutral ${greyBox}`}>
      <InfoIcon className="size-5" />
      <span className="min-w-0 break-words">{t("itemForm.priceNote")}</span>
    </p>
  );
}
