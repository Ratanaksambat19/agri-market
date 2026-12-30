"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ApiError, type Ref, type SaleDetail, type SaleSummary } from "@agri/api";
import { atTime, formatShortDay, useNow } from "@agri/shared";
import { GO_BACK, Notice, QueryState, ScreenLayout, SelectField, showToast, TextField, useBackGuard } from "@agri/ui";
import { ActionButton } from "@/access";
import { t } from "@/lib/i18n";
import { changeNewSale, forgetNewSale, useNewSale } from "@/lib/newSale";
import { useCreateDraft, useProvinces, useSaveDraft } from "@/queries/sales";
import {
  closingTimes,
  dayPassed,
  detailsOf,
  draftRefused,
  errorsOf,
  sellingDays,
  sendingDraft,
  useDraftDetails,
  useNewDetails,
  useSentDraft,
  type Details,
  type Errors,
} from "./detailsForm";
import { DraftMenu } from "./DraftMenu";
import { LostAnswer } from "./LostAnswer";

/** Where to go after saving: on to step 3, or back to the list with "Save as draft". */
type Next = "check" | "list";

const MINUTE = 60_000;

/** Step 2. Without a sale it is a new one, which becomes a draft here, when every field is filled in. */
export function DetailsStep({ sale }: { sale?: SaleDetail }) {
  return sale ? <DraftDetails sale={sale} /> : <NewDetails />;
}

/** Opens the next page. `replace` leaves this page out of the history. */
function useLeave() {
  const router = useRouter();
  return (number: string, next: Next, replace = false) => {
    if (next === "list") {
      showToast(t("draftDetails.saved"));
      return router.replace("/sales", GO_BACK);
    }
    const check = `/sales/${number}/edit/check`;
    if (replace) router.replace(check);
    else router.push(check);
  };
}

function NewDetails() {
  const leave = useLeave();
  const now = useNow(MINUTE);
  const create = useCreateDraft();
  const { sent } = useSentDraft();
  const [next, setNext] = useState<Next>("check");
  /** The draft that was found after a lost answer. */
  const [found, setFound] = useState<SaleSummary | null>(null);
  // Saving empties the new sale, and the form must stay as it was until the next page is there.
  const saved = create.data ?? found;
  const typed = useNewDetails(sellingDays(now)[0]);

  // Next.js keeps this screen when it is left. The next new sale starts without what happened to this one.
  const { reset } = create;
  useEffect(() => () => {
    reset();
    setFound(null);
  }, [reset]);
  // Nobody can cancel a request that was sent, so nobody leaves before its answer.
  useBackGuard(create.isPending, () => {});

  function send(next: Next, details: Details) {
    const input = { ...details, items: useNewSale.getState().items ?? [] };
    setNext(next);
    sendingDraft(input);
    create.mutate(input, {
      onSuccess: ({ number }) => leave(number, next, true),
      onError: (error) => {
        if (!mayBeSaved(error)) draftRefused();
      },
    });
  }

  function open(sale: SaleSummary) {
    setNext("check");
    setFound(sale);
    forgetNewSale(sale.number);
    leave(sale.number, "check", true);
  }

  return (
    <DetailsForm
      values={saved ? detailsOf(saved) : typed}
      onChange={changeNewSale}
      sending={create.isPending || saved ? next : null}
      notice={create.error && !mayBeSaved(create.error) && <NewSaleProblem error={create.error} />}
      onSend={send}
      instead={sent && !create.isPending && !saved ? (buttons) => <LostAnswer sent={sent} onOpen={open}>{buttons}</LostAnswer> : undefined}
    />
  );
}

/** No answer, or a broken server in between. */
const mayBeSaved = (error: Error) => error instanceof ApiError && (error.status === 0 || error.status >= 500);

function NewSaleProblem({ error }: { error: Error }) {
  const { code, details } = error instanceof ApiError ? error : { code: "UNKNOWN", details: null };
  const fields: unknown = Object(details).fields;
  if (code !== "INVALID_INPUT" || !Array.isArray(fields) || !fields.includes("items")) {
    return <Notice tone="warning">{t("error.UNKNOWN")}</Notice>;
  }
  return (
    <Notice tone="warning">
      <p>{t("draftDetails.itemsInvalid")}</p>
      <Link href="/sales/new" {...GO_BACK} className="flex min-h-11 items-center font-semibold underline">
        {t("draftDetails.chooseItems")}
      </Link>
    </Notice>
  );
}

function DraftDetails({ sale }: { sale: SaleDetail }) {
  const router = useRouter();
  const leave = useLeave();
  const save = useSaveDraft(sale);
  const { values, change, startAgain } = useDraftDetails(sale);
  const [next, setNext] = useState<Next>("check");
  const { reset } = save;
  // Next.js keeps this screen when it is left. An old error must not show when the person comes back.
  useEffect(() => reset, [reset]);

  function send(next: Next, details: Details) {
    const known = detailsOf(sale);
    const fields = (Object.keys(known) as (keyof Details)[]).filter((field) => details[field] !== known[field]);
    if (fields.length === 0) return leave(sale.number, next);
    setNext(next);
    save.mutate(Object.fromEntries(fields.map((field) => [field, details[field]])), {
      onSuccess: () => {
        startAgain();
        leave(sale.number, next);
      },
      onError: (error) => {
        const code = error instanceof ApiError ? error.code : "UNKNOWN";
        // The form then shows the new version, which is in `sale` by now.
        if (code === "CHANGED") startAgain();
        // The page moves to the open sale by itself.
        if (code === "INVALID_STATUS") showToast(t("draftDetails.alreadyOpen"), "warning");
        if (code === "NOT_FOUND") {
          showToast(t("draftDetails.deleted"), "error");
          router.replace("/sales", GO_BACK);
        }
      },
    });
  }

  return (
    <DetailsForm
      sale={sale}
      values={values}
      onChange={change}
      sending={save.isPending ? next : null}
      notice={save.error && <Notice tone="warning">{messageOf(save.error)}</Notice>}
      onSend={send}
    />
  );
}

function messageOf(error: Error): string {
  const code = error instanceof ApiError ? error.code : "UNKNOWN";
  if (code === "CHANGED") return t("draftDetails.changed");
  return code === "NETWORK" ? t("error.NETWORK") : t("error.UNKNOWN");
}

interface FormProps {
  sale?: SaleDetail;
  values: Details;
  onChange: (more: Partial<Details>) => void;
  /** The button that is busy. */
  sending: Next | null;
  notice?: ReactNode;
  /** Only called when every field is right. */
  onSend: (next: Next, details: Details) => void;
  /** Decides whether to show the two buttons. */
  instead?: (buttons: ReactNode) => ReactNode;
}

/** The same form for a new sale and a draft. */
function DetailsForm({ sale, values, onChange, sending, notice, onSend, instead }: FormProps) {
  const provinces = useProvinces();
  const now = useNow(MINUTE);
  const content = useRef<HTMLDivElement>(null);
  // Errors only show after the first try. From then on each one goes away when its field is right.
  const [tried, setTried] = useState(false);
  useEffect(() => () => setTried(false), []);
  const errors = errorsOf(values, provinces.data ?? [], now);

  function send(next: Next) {
    if (Object.keys(errors).length === 0) return onSend(next, { ...values, name: values.name.trim() });
    // Draws the errors first, so the first one can get the focus.
    flushSync(() => setTried(true));
    content.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  const button = (next: Next, label: string) => {
    const props = {
      variant: next === "check" ? "primary" : "secondary",
      loading: sending === next,
      disabled: sending !== null,
      onClick: () => send(next),
      children: label,
    } as const;
    return sale ? <ActionButton action="sales.edit" status={sale.status} {...props} /> : <ActionButton action="sales.create" {...props} />;
  };
  const buttons = (
    <>
      {button("check", t("draftDetails.continue"))}
      {button("list", t("draftDetails.save"))}
    </>
  );

  return (
    <ScreenLayout
      title={t("draftDetails.title")}
      subtitle={[sale?.number, t("draftDetails.step")].filter(Boolean).join(" · ")}
      back={sale ? `/sales/${sale.number}/edit/items` : "/sales/new"}
      onBack={() => sending === null}
      end={sale && <DraftMenu sale={sale} />}
      bottom={provinces.data && (
        <>
          {notice}
          {instead ? instead(buttons) : buttons}
        </>
      )}
    >
      <QueryState query={provinces} skeleton={["h-19", "h-19", "h-19", "h-19"]}>
        {(all) => (
          <div ref={content}>
            <Fields values={values} onChange={onChange} errors={tried ? errors : {}} provinces={all} now={now} />
          </div>
        )}
      </QueryState>
    </ScreenLayout>
  );
}

interface FieldsProps {
  values: Details;
  onChange: (more: Partial<Details>) => void;
  errors: Errors;
  provinces: Ref[];
  now: number;
}

function Fields({ values, onChange, errors, provinces, now }: FieldsProps) {
  const { name, provinceId, sellingDate, closingTime } = values;
  const days = sellingDays(now);
  return (
    <div className="flex flex-col gap-4">
      <TextField label={t("draftDetails.name")} value={name} onChange={(name) => onChange({ name })} error={errors.name} />
      <SelectField
        label={t("draftDetails.province")}
        value={provinceId}
        onChange={(provinceId) => onChange({ provinceId })}
        options={provinces.map(({ id, name }) => ({ value: id, label: name }))}
        error={errors.provinceId}
      />
      {/* Side by side when both days fit in one line. */}
      <div className="flex flex-wrap gap-x-2.5 gap-y-4">
        <div className="min-w-0 grow basis-48">
          <SelectField
            label={t("draftDetails.sellingDate")}
            value={sellingDate}
            onChange={(sellingDate) => onChange({ sellingDate })}
            options={days.map((day) => ({ value: day, label: formatShortDay(day) }))}
            error={dayPassed(values, now) ? t("draftDetails.dayPassed") : errors.sellingDate}
          />
        </div>
        {/* Not a field. It is always the day after the selling day. */}
        <div>
          <p className="mb-1.5 text-[15px] font-semibold">{t("draftDetails.pickupDate")}</p>
          <p className="flex min-h-12 items-center">{days.includes(sellingDate) ? formatShortDay(atTime(sellingDate, 1)) : "–"}</p>
        </div>
      </div>
      <SelectField
        label={t("draftDetails.closingTime")}
        value={closingTime}
        onChange={(closingTime) => onChange({ closingTime })}
        options={closingTimes(closingTime).map((time) => ({ value: time, label: time }))}
        error={errors.closingTime}
      />
      <p className="text-sm/normal text-muted">{t("draftDetails.closingHelp")}</p>
    </div>
  );
}
