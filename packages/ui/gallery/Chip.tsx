import { Chip } from "../src";
import { Example } from "./Example";

export function ChipGallery() {
  return (
    <Example name="tones">
      <div className="flex flex-wrap gap-2">
        <Chip tone="info">info</Chip>
        <Chip tone="ready">ready</Chip>
        <Chip tone="waiting">waiting</Chip>
        <Chip tone="neutral">neutral</Chip>
        <Chip tone="ready">អាចមកទទួលបាន</Chip>
      </div>
    </Example>
  );
}
