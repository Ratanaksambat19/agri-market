"use client";

import type { ReactNode } from "react";
import type { DraftInput, SaleSummary } from "@agri/api";
import { Button, Notice } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useSales } from "@/queries/sales";
import { isSameDraft } from "./detailsForm";

interface Props {
  sent: DraftInput;
  /** The draft was saved after all. */
  onOpen: (sale: SaleSummary) => void;
  /** The buttons that send it. They only come back when the list says that there is no such draft. */
  children: ReactNode;
}

/**
 * A new draft was sent, but no answer came. Sending it again could make a second one, so this looks in the list first.
 * It works without the person: they only see the result.
 */
export function LostAnswer({ sent, onOpen, children }: Props) {
  const sales = useSales("in_progress");
  // An older list does not know about this draft.
  const isNew = sales.isFetchedAfterMount && sales.isSuccess;
  const draft = isNew ? sales.data.find((sale) => isSameDraft(sale, sent)) : undefined;

  if (draft) {
    return (
      <>
        <Notice tone="info">{t("draftDetails.wasSaved", { number: draft.number })}</Notice>
        <Button loading={false} onClick={() => onOpen(draft)}>{t("draftDetails.continue")}</Button>
      </>
    );
  }
  if (isNew) {
    return (
      <>
        <Notice tone="warning">{t("draftDetails.notSaved")}</Notice>
        {children}
      </>
    );
  }
  return (
    <>
      <Notice tone="warning">{sales.isFetching ? t("draftDetails.looking") : t("draftDetails.unsure")}</Notice>
      <Button loading={sales.isFetching} onClick={() => void sales.refetch()}>{t("common.tryAgain")}</Button>
    </>
  );
}
