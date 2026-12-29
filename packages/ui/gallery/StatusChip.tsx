import { Card, StatusChip } from "../src";
import { statusTones } from "../src/StatusChip";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

export function StatusChipGallery() {
  return (
    <>
      {(["sale", "delivery", "order"] as const).map((kind) => (
        <Example key={kind} name={kind}>
          <div className="flex flex-wrap gap-2">
            {Object.keys(statusTones[kind]).map((status) => <StatusChip key={status} kind={kind} status={status} />)}
          </div>
        </Example>
      ))}
      <Example name="next to a long name">
        <Card>
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 font-semibold break-words">{LONG_KHMER}</p>
            <StatusChip kind="order" status="past" />
          </div>
        </Card>
      </Example>
      <Example name="a status this app does not know yet"><div><StatusChip kind="sale" status="on_hold" /></div></Example>
    </>
  );
}
