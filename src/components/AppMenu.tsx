"use client";

import { useId, useState } from "react";
import { DEMO } from "@/features/demo/config";
import { copy, languages, setLocale, useLocale } from "@/lib/copy";
import { ButtonLink } from "./Button";
import { ChoiceCard } from "./ChoiceCard";
import { MenuIcon } from "./icons";
import { Sheet } from "./Sheet";

/** The burger menu at the top right. */
export function AppMenu({ className, showBot }: { className: string; showBot: boolean }) {
  const [open, setOpen] = useState(false);
  // Next.js keeps earlier screens mounted, so a shared name would join their menus into one radio group.
  const group = useId();
  const locale = useLocale((state) => state.locale);
  return (
    <>
      <button type="button" aria-label={copy.menu.open} aria-haspopup="dialog" onClick={() => setOpen(true)} className={className}>
        <MenuIcon />
      </button>
      <Sheet open={open} title={copy.menu.title} onClose={() => setOpen(false)}>
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2 font-semibold">{copy.menu.language}</legend>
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
        {DEMO && showBot && (
          <ButtonLink href="/demo/bot" variant="secondary" onClick={() => setOpen(false)}>
            {copy.menu.botMessages}
          </ButtonLink>
        )}
      </Sheet>
    </>
  );
}
