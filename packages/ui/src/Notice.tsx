import type { ReactNode } from "react";
import { AlertIcon, InfoIcon } from "./icons";

const tones = {
  info: { box: "bg-info-bg text-info", Icon: InfoIcon, role: undefined },
  warning: { box: "bg-waiting-bg text-waiting", Icon: AlertIcon, role: "alert" },
};

export function Notice({ tone, title, children }: { tone: keyof typeof tones; title?: string; children: ReactNode }) {
  const { box, Icon, role } = tones[tone];
  return (
    <div role={role} className={`flex gap-2.5 rounded-button p-3 text-[15px] ${box}`}>
      <Icon className="mt-0.5 size-5" />
      <div className="min-w-0 flex-1 break-words">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}
