import { Skeleton } from "../src";
import { Example } from "./Example";

export function SkeletonGallery() {
  return (
    <>
      <Example name="normal"><Skeleton /></Example>
      <Example name="shaped like the content"><Skeleton blocks={["h-8", "h-16", "h-16"]} /></Example>
    </>
  );
}
