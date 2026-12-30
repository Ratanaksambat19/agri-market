"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, type SaleDetail } from "@agri/api";
import { formatKg, formatRiel } from "@agri/shared";
import {
  BoxIcon,
  Card,
  CheckRow,
  GO_BACK,
  matches,
  Message,
  Notice,
  NumberField,
  PlusIcon,
  PullToRefresh,
  QueryState,
  ScreenLayout,
  SearchField,
  showToast,
} from "@agri/ui";
import { ActionButton, ActionLink, Can } from "@/access";
import { t } from "@/lib/i18n";
import { itemName } from "@/lib/itemName";
import { changeNewSale } from "@/lib/newSale";
import { useItems } from "@/queries/items";
import { useSaveDraft } from "@/queries/sales";
import { DraftMenu } from "./DraftMenu";
import { useItemsForm, type ItemChoice } from "./itemsForm";

/** As many digits as there is room for in the box. */
const MOST_KG = 9999;
const MOST_RIEL = 999_999;

/** Step 1. Without a sale it is a new one. Its items stay in useNewSale, because the server needs step 2 as well. */
export function ItemsStep({ sale }: { sale?: SaleDetail }) {
  const items = useItems();
  const form = useItemsForm(items.data ?? [], sale);
  const [search, setSearch] = useState("");

  const here = sale ? `/sales/${sale.number}/edit/items` : "/sales/new";
  const newItem = `/items/new?return=${here}`;
  const found = form.rows.filter(({ item }) => matches([item.nameKm, item.nameEn, item.code].join(" "), search));

  return (
    <ScreenLayout
      title={t("draftItems.title")}
      subtitle={[sale?.number, t("draftItems.step")].filter(Boolean).join(" · ")}
      back="/sales"
      end={sale && <DraftMenu sale={sale} />}
      bottom={form.rows.length > 0 && (sale ? <SaveDraft sale={sale} form={form} /> : <KeepForDetails form={form} />)}
    >
      <PullToRefresh onRefresh={() => items.refetch()}>
        <QueryState query={items} skeleton={["h-12", "h-96"]}>
          {() =>
            form.rows.length === 0 ? (
              <Message icon={<BoxIcon className="size-12" />} title={t("draftItems.empty")} text={t("draftItems.emptyText")}>
                <ActionLink action="items.create" href={newItem}>{t("draftItems.add")}</ActionLink>
              </Message>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="flex gap-2.5">
                  <div className="min-w-0 flex-1">
                    <SearchField label={t("draftItems.search")} value={search} onChange={setSearch} />
                  </div>
                  <Can action="items.create">
                    <Link
                      href={newItem}
                      aria-label={t("draftItems.add")}
                      className="flex size-12 shrink-0 items-center justify-center rounded-button bg-primary text-white active:bg-primary/90"
                    >
                      <PlusIcon />
                    </Link>
                  </Can>
                </div>
                <p className="text-sm/normal text-muted">{t("draftItems.help")}</p>
                {form.rows.some(({ hidden, checked }) => hidden && checked) && (
                  <Notice tone="warning">{t("draftItems.hiddenNotice")}</Notice>
                )}
                {/* A narrow phone needs the room of the photo for the name. */}
                <Card className="divide-y divide-line px-3.5 max-[380px]:[&_.size-16]:size-12 max-[380px]:[&_img]:size-11">
                  {found.length === 0 && <p className="py-3.5 text-muted">{t("draftItems.noMatch")}</p>}
                  {found.map((row) => <ItemChoiceRow key={row.item.id} row={row} form={form} />)}
                </Card>
              </div>
            )
          }
        </QueryState>
      </PullToRefresh>
    </ScreenLayout>
  );
}

type Form = ReturnType<typeof useItemsForm>;

function ItemChoiceRow({ row, form }: { row: ItemChoice; form: Form }) {
  const { item, checked, kg, price, hidden } = row;
  const name = itemName(item);
  return (
    <div className="py-2.5">
      <CheckRow
        size="large"
        photoUrl={item.photoUrl}
        name={name}
        detail={t("common.pricePerKg", { price: formatRiel(price || item.pricePerKg) })}
        detail2={hidden ? t("draftItems.hidden") : undefined}
        checked={checked}
        onChange={(next) => form.tick(row, next)}
        end={
          <div className="w-25">
            <NumberField
              compact
              label={t("draftItems.quantity", { name })}
              suffix={t("draftItems.unit")}
              max={MOST_KG}
              value={kg}
              onChange={(next) => form.type(row, next)}
            />
          </div>
        }
      />
      {checked && (
        <div className="mt-2 flex items-start justify-end gap-3">
          <div className="flex min-h-11 flex-col items-end justify-center text-sm/normal text-muted">
            {/* The box has a name of its own, with the item in it. */}
            <span aria-hidden="true">{t("draftItems.price")}</span>
            {price !== item.pricePerKg && <span>{t("draftItems.usualPrice", { price: formatRiel(item.pricePerKg) })}</span>}
          </div>
          <div className="w-25 shrink-0">
            <NumberField
              compact
              label={t("draftItems.priceOf", { name })}
              suffix="៛"
              max={MOST_RIEL}
              value={price}
              onChange={(next) => form.typePrice(row, next)}
              error={price ? undefined : t("draftItems.priceMissing")}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/** "Continue, 5 items, 300 kg", or what is still needed. */
function continueText({ chosen, needsPrice }: Form): string {
  if (chosen.length === 0) return t("draftItems.chooseOne");
  if (needsPrice) return t("draftItems.pricesMissing");
  const kg = chosen.reduce((sum, { offeredKg }) => sum + offeredKg, 0);
  return t("draftItems.continue", { count: chosen.length, kg: formatKg(kg) });
}

const isReady = ({ chosen, needsPrice }: Form) => chosen.length > 0 && !needsPrice;

/** A new sale has no draft before step 2 is complete. */
function KeepForDetails({ form }: { form: Form }) {
  const router = useRouter();
  function next() {
    // Also without a change: an item that was hidden in the meantime is still in there.
    changeNewSale({ items: form.chosen });
    router.push("/sales/new/details");
  }
  return (
    <ActionButton action="sales.create" loading={false} disabled={!isReady(form)} onClick={next}>
      {continueText(form)}
    </ActionButton>
  );
}

function SaveDraft({ sale, form }: { sale: SaleDetail; form: Form }) {
  const router = useRouter();
  const save = useSaveDraft(sale);
  const { reset } = save;
  // Next.js keeps this screen when it is left. An old error must not show when the person comes back.
  useEffect(() => reset, [reset]);

  const next = () => router.push(`/sales/${sale.number}/edit/details`);
  function send() {
    if (!form.isChanged) return next();
    save.mutate({ items: form.chosen }, {
      onSuccess: () => {
        form.startAgain();
        next();
      },
      onError: (error) => {
        const code = error instanceof ApiError ? error.code : "UNKNOWN";
        // The form then shows the new version, which is in `sale` by now.
        if (code === "CHANGED") form.startAgain();
        // The page moves to the open sale by itself.
        if (code === "INVALID_STATUS") showToast(t("draftItems.alreadyOpen"), "warning");
        if (code === "NOT_FOUND") {
          showToast(t("draftItems.deleted"), "error");
          router.replace("/sales", GO_BACK);
        }
      },
    });
  }

  return (
    <>
      {save.error && <Notice tone="warning">{messageOf(save.error)}</Notice>}
      <ActionButton action="sales.edit" status={sale.status} loading={save.isPending} disabled={!isReady(form)} onClick={send}>
        {continueText(form)}
      </ActionButton>
    </>
  );
}

function messageOf(error: Error): string {
  const code = error instanceof ApiError ? error.code : "UNKNOWN";
  if (code === "CHANGED") return t("draftItems.changed");
  if (code === "INVALID_INPUT") return t("draftItems.invalid");
  return code === "NETWORK" ? t("error.NETWORK") : t("error.UNKNOWN");
}
