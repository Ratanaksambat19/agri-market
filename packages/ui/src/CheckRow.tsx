import { ItemText, type ItemRowProps } from "./ItemRow";

interface Props extends ItemRowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** An ItemRow to tick. The end is outside the label, so tapping it does not tick the row. */
export function CheckRow({ checked, onChange, end, ...item }: Props) {
  return (
    <div className="flex items-center gap-3">
      <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="size-6 shrink-0 accent-primary"
        />
        <ItemText {...item} />
      </label>
      {end && <div className="shrink-0">{end}</div>}
    </div>
  );
}
