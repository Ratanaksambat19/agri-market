import { t } from "@/lib/i18n";

/** For QueryState: this title, with a way back to the open sales. */
export const notFound = (title: string) => ({
  title,
  text: t("notFound.text"),
  link: { href: "/sales", label: t("sale.seeAll") },
});
