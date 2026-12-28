"use client";

import { Sheet } from "@agri/ui";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";
import { useDemoPanel } from "./useLongPress";

/** The presenter plays the staff side here. BUYER-10 builds this. */
export function DemoPanel() {
  const { open, setOpen } = useDemoPanel();
  return (
    <Sheet open={open} title={t("demo.title")} onClose={() => setOpen(false)}>
      <p className="-mt-2 text-[15px] text-muted">{t("demo.intro")}</p>
      <StubNote task="BUYER-10" />
    </Sheet>
  );
}
