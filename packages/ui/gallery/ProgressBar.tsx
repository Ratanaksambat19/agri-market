import { ProgressBar } from "../src";
import { Example } from "./Example";

export function ProgressBarGallery() {
  return (
    <>
      {[[0, 41], [31, 41], [41, 41], [50, 41], [0, 0]].map(([value, max]) => (
        <Example key={`${value}/${max}`} name={`${value} of ${max}`}>
          <ProgressBar value={value} max={max} label="Orders collected" />
        </Example>
      ))}
    </>
  );
}
