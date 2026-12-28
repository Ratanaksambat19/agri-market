"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { useBuyer } from "@/lib/api/hooks";
import { t, languages, setLocale, useLocale } from "@/lib/i18n";
import { showTelegramMenu } from "@/lib/telegram";
import { Avatar } from "./Avatar";
import { ChoiceCard } from "./ChoiceCard";
import { MenuIcon } from "./icons";
import { Sheet } from "./Sheet";

/** Opens from a burger button, or without one from "Settings" in Telegram's own menu. */
export function AppMenu({ buttonClassName, signedIn }: { buttonClassName?: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  // Next.js keeps earlier screens mounted, so a shared name would join their menus into one radio group.
  const group = useId();
  const pathname = usePathname();
  const buyer = useBuyer().data;
  const locale = useLocale((state) => state.locale);

  useEffect(() => {
    if (!buttonClassName) return showTelegramMenu(() => setOpen(true));
  }, [buttonClassName]);

  return (
    <>
      {buttonClassName && (
        <button type="button" aria-label={t("menu.open")} aria-haspopup="dialog" onClick={() => setOpen(true)} className={buttonClassName}>
          <MenuIcon />
        </button>
      )}
      <Sheet drawer open={open} title={t("menu.title")} onClose={() => setOpen(false)}>
        {signedIn && buyer && pathname !== "/profile" && (
          <Link
            href={`/profile?from=${encodeURIComponent(pathname)}`}
            onClick={() => setOpen(false)}
            className="flex min-h-12 items-center gap-3 rounded-button border border-control px-3 py-2 active:bg-primary-tint"
          >
            <Avatar buyer={buyer} className="size-10" />
            <span className="min-w-0">
              <span className="block font-semibold">{t("profile.title")}</span>
              <span className="block truncate text-sm text-muted">{buyer.name}</span>
            </span>
          </Link>
        )}
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2 font-semibold">{t("menu.language")}</legend>
          {languages.map((language) => (
            <ChoiceCard
              key={language.locale}
              name={group}
              checked={language.locale === locale}
              // Every screen is drawn again in the new language, which also closes this menu.
              onChange={() => setLocale(language.locale)}
            >
              <span lang={language.locale} className="font-semibold">{language.name}</span>
            </ChoiceCard>
          ))}
        </fieldset>
      </Sheet>
    </>
  );
}
