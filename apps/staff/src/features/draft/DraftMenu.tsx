"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, type SaleDetail } from "@agri/api";
import { ConfirmSheet, GO_BACK, headerButton, Notice, Sheet, showToast } from "@agri/ui";
import { ActionButton, Can } from "@/access";
import { t } from "@/lib/i18n";
import { useDeleteDraft } from "@/queries/sales";

/** In the header of the create steps. A new sale has no menu, because nothing is saved yet. */
export function DraftMenu({ sale }: { sale: SaleDetail }) {
  return (
    <Can action="sales.delete" status={sale.status}>
      <Menu sale={sale} />
    </Can>
  );
}

function Menu({ sale }: { sale: SaleDetail }) {
  const router = useRouter();
  const remove = useDeleteDraft(sale);
  const [open, setOpen] = useState<"menu" | "confirm" | null>(null);
  const close = () => setOpen(null);

  function ask() {
    // Without the error of an earlier try.
    remove.reset();
    setOpen("confirm");
  }

  function send() {
    remove.mutate(undefined, {
      onSuccess: () => {
        showToast(t("draftMenu.deleted"));
        close();
        router.replace("/sales", GO_BACK);
      },
      onError: (error) => {
        const code = error instanceof ApiError ? error.code : "UNKNOWN";
        // The new version is on the screen by now. Nobody should delete it before they have seen it.
        if (code === "CHANGED") showToast(t("draftMenu.changed"), "warning");
        // The page moves to the open sale by itself.
        if (code === "INVALID_STATUS") showToast(t("draftMenu.alreadyOpen"), "warning");
        if (code === "CHANGED" || code === "INVALID_STATUS") close();
      },
    });
  }

  const { error } = remove;
  return (
    <>
      <button type="button" aria-label={t("draftMenu.title")} onClick={() => setOpen("menu")} className={headerButton}>
        <MoreIcon />
      </button>
      <Sheet open={open === "menu"} title={sale.name} onClose={close}>
        <button
          type="button"
          onClick={ask}
          className="-mx-4 flex min-h-13 items-center gap-3 px-4 py-2.5 text-left font-semibold text-danger active:bg-neutral-bg"
        >
          <BinIcon />
          <span className="min-w-0 break-words">{t("draftMenu.delete")}</span>
        </button>
      </Sheet>
      <ConfirmSheet
        open={open === "confirm"}
        title={t("draftMenu.askTitle")}
        onClose={close}
        confirm={
          <ActionButton action="sales.delete" status={sale.status} loading={remove.isPending} onClick={send}>
            {t("draftMenu.confirm")}
          </ActionButton>
        }
        cancelLabel={t("draftMenu.cancel")}
      >
        <p>{t("draftMenu.askText")}</p>
        {error && (
          <Notice tone="warning">
            {error instanceof ApiError && error.code === "NETWORK" ? t("draftMenu.lost") : t("error.UNKNOWN")}
          </Notice>
        )}
      </ConfirmSheet>
    </>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-6">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

function BinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-6 shrink-0">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
    </svg>
  );
}
