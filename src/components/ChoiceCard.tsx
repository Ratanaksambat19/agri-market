import type { ReactNode } from "react";

interface Props {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}

/** A radio button drawn as a card. */
export function ChoiceCard({ name, checked, onChange, children }: Props) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-button border border-control bg-white px-3 py-2 has-checked:border-primary has-checked:bg-primary-tint has-focus-visible:outline-3 has-focus-visible:outline-primary">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="size-[22px] shrink-0 accent-primary focus-visible:outline-none"
      />
      {children}
    </label>
  );
}
