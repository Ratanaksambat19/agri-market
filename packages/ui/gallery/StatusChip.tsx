import { StatusChip } from "../src";
import { Example } from "./Example";

const statuses = {
  sale: ["draft", "open", "closed", "packing", "on_the_way", "arrived", "ready_for_pickup", "completed"],
  delivery: ["waiting_goods", "packing", "on_the_way", "arrived", "ready_for_pickup", "finished", "skipped"],
  order: ["ordered", "partly_ready", "ready_for_pickup", "paid", "not_collected", "past"],
} as const;

export function StatusChipGallery() {
  return (
    <>
      {(["sale", "delivery", "order"] as const).map((kind) => (
        <Example key={kind} name={kind}>
          <div className="flex flex-wrap gap-2">
            {statuses[kind].map((status) => <StatusChip key={status} kind={kind} status={status} />)}
          </div>
        </Example>
      ))}
    </>
  );
}
