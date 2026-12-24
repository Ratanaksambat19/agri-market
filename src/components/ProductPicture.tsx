import Image from "next/image";

const sizes = {
  small: { box: "size-[30px] rounded-lg", image: "size-7" },
  medium: { box: "size-11 rounded-[10px]", image: "size-10" },
  large: { box: "size-16 rounded-[10px]", image: "size-[58px]" },
  card: { box: "", image: "size-28" },
};

// Every size uses the same file, so a photo loads once and is ready on the next screen.
const PIXELS = 112;

// The photos have a white background. Multiply lets the tile colour show through it.
/** Decorative: the product name is always written nearby. */
export function ProductPicture({ image, size = "medium" }: { image: string; size?: keyof typeof sizes }) {
  const { box, image: imageSize } = sizes[size];
  return (
    <span className={`flex shrink-0 items-center justify-center bg-produce ${box}`}>
      <Image src={image} alt="" width={PIXELS} height={PIXELS} loading="eager" className={`mix-blend-multiply ${imageSize}`} />
    </span>
  );
}
