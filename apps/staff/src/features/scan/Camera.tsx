import { useEffect, useEffectEvent, type ComponentProps } from "react";
import { QrScanner, useKeyboard } from "@agri/ui";
import { t } from "@/lib/i18n";

type Props = Omit<ComponentProps<typeof QrScanner>, "active"> & {
  /** A code was read, and the server is looking for it. */
  checking: boolean;
};

export function Camera({ checking, ...scanner }: Props) {
  // Someone who types needs the room for the field, and must not scan by accident.
  const { open: typing } = useKeyboard();
  return (
    <div className="relative in-data-keyboard:hidden">
      <Picture active={!typing} {...scanner} />
      <div role="status" className={checking ? "absolute inset-0 flex items-center justify-center rounded-card bg-ink/70 font-semibold text-white" : ""}>
        {checking && t("scan.checking")}
      </div>
    </div>
  );
}

function Picture(props: ComponentProps<typeof QrScanner>) {
  // Testing without a camera: ?scan=<token> in the address acts like a scan. Written out here, so a real build leaves it out.
  if (process.env.NEXT_PUBLIC_AUTH === "mock") {
    const code = new URLSearchParams(window.location.search).get("scan");
    if (code !== null) return <TestCamera code={code} onCode={props.onCode} />;
  }
  return <QrScanner {...props} />;
}

function TestCamera({ code, onCode }: { code: string; onCode: (code: string) => void }) {
  const found = useEffectEvent(onCode);
  useEffect(() => {
    // Later, because React's strict mode starts everything twice.
    const timer = setTimeout(() => found(code));
    return () => clearTimeout(timer);
  }, [code]);
  return <div data-test-camera className="aspect-square rounded-card bg-ink" />;
}
