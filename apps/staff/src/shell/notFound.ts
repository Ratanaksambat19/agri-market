import { t } from "@/lib/i18n";

/** For QueryState: this title, with a way back. */
export const notFound = (title: string, back: string) => ({
  title,
  text: t("shell.linkText"),
  link: { href: back, label: t("common.back") },
});
