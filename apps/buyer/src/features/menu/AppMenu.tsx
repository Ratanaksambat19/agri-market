"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ChoiceCard, MenuIcon, oneLine, Sheet, showToast } from "@agri/ui";
import { Can } from "@/access";
import { Avatar } from "@/components/Avatar";
import { getLocale, languages, setLocale, t, useLocale, type Locale } from "@/lib/i18n";
import { showTelegramMenu } from "@/lib/telegram";
import { useSaveBuyer, useSession } from "@/queries/session";

/** Opens from a burger button, or without one from "Settings" in Telegram's own menu. */
export function AppMenu({ buttonClassName }: { buttonClassName?: string }) {
  const [open, setOpen] = useState(false);
  // Next.js keeps earlier screens mounted, so a shared name would join their menus into one radio group.
  const group = useId();
  const pathname = usePathname();
  const { buyer } = useSession();
  const locale = useLocale((state) => state.locale);
  const saveLanguage = useSaveBuyer();

  useEffect(() => {
    if (!buttonClassName) return showTelegramMenu(() => setOpen(true));
  }, [buttonClassName]);

  /** Every screen is drawn again in the new language, which also closes this menu. */
  function choose(next: Locale) {
    const before = getLocale();
    setLocale(next);
    // The welcome screen saves it after signing in.
    if (!buyer) return;
    // Not the callbacks of mutate(), because this menu is gone by then.
    saveLanguage.mutateAsync({ locale: next }).catch(() => {
      if (getLocale() === next) setLocale(before);
      showToast(t("profile.languageNotSaved"), "error");
    });
  }

  return (
    <>
      {buttonClassName && (
        <button type="button" aria-label={t("profile.menu.open")} aria-haspopup="dialog" onClick={() => setOpen(true)} className={buttonClassName}>
          <MenuIcon />
        </button>
      )}
      <Sheet drawer open={open} title={t("profile.menu.title")} onClose={() => setOpen(false)}>
        <Can action="profile.edit">
          {buyer && pathname !== "/profile" && (
            <Link
              href={`/profile?from=${encodeURIComponent(pathname)}`}
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center gap-3 rounded-button border border-control px-3 py-2 active:bg-primary-tint"
            >
              <Avatar buyer={buyer} className="size-10" />
              <span className="min-w-0">
                <span className="block font-semibold">{t("profile.title")}</span>
                <span className={`block text-sm text-muted ${oneLine}`}>{buyer.name}</span>
              </span>
            </Link>
          )}
        </Can>
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-4.5 font-semibold">{t("profile.menu.language")}</legend>
          {languages.map((language) => (
            <ChoiceCard
              key={language.locale}
              name={group}
              checked={language.locale === locale}
              onChange={() => choose(language.locale)}
            >
              <span lang={language.locale} className="font-semibold">{language.name}</span>
            </ChoiceCard>
          ))}
        </fieldset>
      </Sheet>
    </>
  );
}
