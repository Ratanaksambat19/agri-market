"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError, type PostPreview, type SaleDetail } from "@agri/api";
import { atTime, formatDate, formatKg, formatShortDay, formatTime, toMs, useNow } from "@agri/shared";
import { ButtonLink, Card, ConfirmSheet, GO_BACK, Notice, PullToRefresh, QueryState, Row, ScreenLayout, showToast } from "@agri/ui";
import { ActionButton, Can, useAccess } from "@/access";
import { SaleItems } from "@/components/SaleItems";
import { t } from "@/lib/i18n";
import { keys } from "@/queries/keys";
import { usePostPreview, usePublishSale } from "@/queries/sales";
import { DraftMenu } from "./DraftMenu";
import { readPost } from "./postText";

/** Step 3. */
export function CheckStep({ sale }: { sale: SaleDetail }) {
  const router = useRouter();
  const client = useQueryClient();
  const now = useNow(10_000);
  const canEdit = useCanEdit();
  const preview = usePostPreview(sale);
  const publish = usePublishSale(sale);
  const [asking, setAsking] = useState(false);
  const { reset } = publish;
  // Next.js keeps this screen when it is left. An old error must not show when the person comes back.
  useEffect(() => reset, [reset]);

  const { error } = publish;
  const problems = problemsOf(sale, now, fieldsOf(error));

  const refresh = () =>
    Promise.all([keys.sale(sale.number), keys.postPreview(sale.number)].map((queryKey) => client.invalidateQueries({ queryKey })));

  function open() {
    publish.mutate(undefined, {
      // After a success the page moves to the open sale by itself.
      onSuccess: () => showToast(t("draftCheck.opened")),
      onError: (error) => {
        setAsking(false);
        const code = error instanceof ApiError ? error.code : "UNKNOWN";
        if (code === "INVALID_STATUS") showToast(t("draftCheck.alreadyOpen"), "warning");
        if (code === "NOT_FOUND") {
          showToast(t("draftCheck.deleted"), "error");
          router.replace("/sales", GO_BACK);
        }
      },
    });
  }

  return (
    <ScreenLayout
      title={t("draftCheck.title")}
      subtitle={[sale.number, t("draftCheck.step")].join(" · ")}
      back={`/sales/${sale.number}/edit/details`}
      end={<DraftMenu sale={sale} />}
      bottom={
        <>
          {/* Without the permission nobody needs to know why it cannot open. */}
          <Can action="sales.publish" status={sale.status}>
            {problems.map((problem) => <ProblemNotice key={problem} problem={problem} sale={sale} />)}
            {error && problems.length === 0 && <Notice tone="warning">{messageOf(error)}</Notice>}
          </Can>
          {problems.length === 0 && (
            <ActionButton
              action="sales.publish"
              status={sale.status}
              icon={<SendIcon />}
              loading={publish.isPending}
              onClick={() => setAsking(true)}
            >
              {t("draftCheck.open")}
            </ActionButton>
          )}
          {canEdit && (
            <ButtonLink variant="secondary" href={`/sales/${sale.number}/edit/items`} {...GO_BACK}>{t("draftCheck.edit")}</ButtonLink>
          )}
        </>
      }
    >
      <PullToRefresh onRefresh={refresh}>
        <div className="flex flex-col gap-3">
          <section>
            <h2 className="mb-2.5 text-[17px] font-semibold">{t("draftCheck.post")}</h2>
            <QueryState query={preview} skeleton={["h-64"]}>{(post) => <Post post={post} />}</QueryState>
          </section>
          <SaleItems sale={sale} />
          <Card className="flex flex-col gap-1.5 p-3.5">
            <Row label={t("draftCheck.goods")} value={t("draftCheck.goodsTotal", { count: sale.itemCount, kg: formatKg(sale.offeredKg) })} />
            <Row label={t("draftCheck.sellingDate")} value={formatShortDay(sale.sellingDate)} />
            <Row label={t("draftCheck.pickupDate")} value={formatShortDay(sale.pickupDate)} />
            <Row label={t("draftCheck.closingTime")} value={formatTime(sale.closesAt)} />
          </Card>
          <Notice tone="warning">{t("draftCheck.warning")}</Notice>
        </div>
      </PullToRefresh>
      <ConfirmSheet
        open={asking}
        title={t("draftCheck.askTitle")}
        onClose={() => setAsking(false)}
        confirm={
          <ActionButton action="sales.publish" status={sale.status} loading={publish.isPending} onClick={open}>
            {t("draftCheck.confirm")}
          </ActionButton>
        }
        cancelLabel={t("draftCheck.cancel")}
      >
        <p>{t("draftCheck.askText")}</p>
      </ConfirmSheet>
    </ScreenLayout>
  );
}

/** This page needs less than the steps before it: they also load the provinces and the items. */
function useCanEdit(): boolean {
  const { can } = useAccess();
  return can("sales.create") && can("items.view");
}

/** The message in the channel. The server writes it in Khmer, whatever language the app has. */
function Post({ post }: { post: PostPreview }) {
  return (
    <div lang="km" className="rounded-card bg-chat p-3">
      <div className="rounded-button bg-white p-3">
        <p className="text-[15px]/normal break-words whitespace-pre-wrap">
          {readPost(post.html).map(({ text, bold }, index) => (bold ? <b key={index} className="font-semibold">{text}</b> : text))}
        </p>
        {/* A picture of the button, because it only works in Telegram. */}
        {post.button && (
          <p className="mt-2.5 rounded-button border border-primary px-3 py-2 text-center text-[15px]/normal font-semibold text-primary">
            {post.button}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------- What stops the sale from opening ----------

/** `notToday` only needs time. The others need a change in an earlier step. */
type Problem = "notToday" | "dayPassed" | "timePassed" | "items" | "details";

/** What the server says is wrong, by the names in DraftInput. */
function fieldsOf(error: Error | null): string[] {
  if (!(error instanceof ApiError) || error.code !== "INVALID_INPUT") return [];
  const { fields }: { fields?: unknown } = Object(error.details);
  // Without names it is still something in the draft.
  return Array.isArray(fields) && fields.length > 0 ? fields.map(String) : ["name"];
}

/** The app knows most of it before anyone presses the button. The server can find more. */
function problemsOf(sale: SaleDetail, now: number, fields: string[]): Problem[] {
  const today = atTime(now, 0);
  const day = toMs(sale.sellingDate);
  const problems: Problem[] = [];
  if (day > today) problems.push("notToday");
  else if (day < today) problems.push("dayPassed");
  else if (toMs(sale.closesAt) <= now || fields.includes("closingTime")) problems.push("timePassed");
  if (sale.items.length === 0 || sale.items.some(({ hidden }) => hidden) || fields.includes("items")) problems.push("items");
  if (problems.length === 0 && fields.length > 0) problems.push("details");
  return problems;
}

function ProblemNotice({ problem, sale }: { problem: Problem; sale: SaleDetail }) {
  if (problem === "notToday") {
    return <Notice tone="info">{t("draftCheck.notToday", { day: formatDate(sale.sellingDate) })}</Notice>;
  }
  const edit = `/sales/${sale.number}/edit`;
  if (problem === "items") {
    return <Fix href={`${edit}/items`} link={t("draftCheck.toItems")}>{t("draftCheck.itemsProblem")}</Fix>;
  }
  const text = { dayPassed: t("draftCheck.dayPassed"), timePassed: t("draftCheck.timePassed"), details: t("draftCheck.detailsProblem") };
  return <Fix href={`${edit}/details`} link={t("draftCheck.toDetails")}>{text[problem]}</Fix>;
}

/** What is wrong, with a link to the step that can change it. */
function Fix({ href, link, children }: { href: string; link: string; children: ReactNode }) {
  const canEdit = useCanEdit();
  return (
    <Notice tone="warning">
      <p>{children}</p>
      {canEdit && (
        <Link href={href} {...GO_BACK} className="-mb-2 flex min-h-11 items-center font-semibold underline">{link}</Link>
      )}
    </Notice>
  );
}

function messageOf(error: Error): string {
  const code = error instanceof ApiError ? error.code : "UNKNOWN";
  if (code === "CHANGED") return t("draftCheck.changed");
  return code === "NETWORK" ? t("error.NETWORK") : t("error.UNKNOWN");
}

/** The paper plane of Telegram. */
function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 3L3 11l7 3 3 7z" />
    </svg>
  );
}
