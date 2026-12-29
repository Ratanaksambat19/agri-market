import { itemEnd, ItemText, type ItemRowProps } from "./ItemRow";

interface Props extends ItemRowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * An ItemRow to tick, on its photo or text too. The end is outside the label: tapping it does not tick the row,
 * and a screen reader does not read it as part of the checkbox. Only the checkbox shows that a row is ticked.
 */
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
      {end && <div className={itemEnd}>{end}</div>}
    </div>
  );
}
