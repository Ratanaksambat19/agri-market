import { ProductPicture } from "../src";
import { Example } from "./Example";
import { PHOTO } from "./samples";

const sizes = ["small", "medium", "large", "card"] as const;

export function ProductPictureGallery() {
  return (
    <>
      {[PHOTO, null].map((photoUrl) => (
        <Example key={photoUrl} name={photoUrl ? "photo" : "no photo"}>
          <div className="flex items-end gap-3">
            {sizes.map((size) => <ProductPicture key={size} photoUrl={photoUrl} size={size} />)}
          </div>
        </Example>
      ))}
    </>
  );
}
