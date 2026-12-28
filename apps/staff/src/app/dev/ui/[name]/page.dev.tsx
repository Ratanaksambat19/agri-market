"use client";

import { notFound, useParams } from "next/navigation";
import { headerButton, ScreenLayout } from "@agri/ui";
import { gallery } from "@agri/ui/gallery";
import { setLocale, useLocale } from "@/lib/i18n";

/** One component in all its states. The button switches the language, because Khmer is taller. */
export default function Page() {
  const { name } = useParams<{ name: string }>();
  const locale = useLocale((state) => state.locale);
  const entry = gallery.find((one) => one.name === name);
  if (!entry) notFound();
  const other = locale === "km" ? "en" : "km";
  return (
    <ScreenLayout
      title={name}
      back="/dev/ui"
      end={<button type="button" onClick={() => setLocale(other)} className={headerButton}>{other}</button>}
    >
      <div className="flex flex-col gap-6">
        <entry.Gallery />
      </div>
    </ScreenLayout>
  );
}
