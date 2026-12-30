import type { ReactNode } from "react";

const tones = {
  info: "bg-info-bg text-info",
  ready: "bg-ready-bg text-ready",
  waiting: "bg-waiting-bg text-waiting",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-neutral-bg text-neutral",
};
export type Tone = keyof typeof tones;

export function Chip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-block shrink-0 rounded-full px-2.5 py-0.5 text-[13px] leading-5 font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}
