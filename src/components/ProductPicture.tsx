import Image from "next/image";

const sizes = {
  small: { box: "size-[30px] rounded-lg", image: 20 },
  medium: { box: "size-11 rounded-[10px]", image: 30 },
  large: { box: "size-16 rounded-[10px]", image: 44 },
};

/** Decorative: the product name is always written nearby. */
export function ProductPicture({ image, size = "medium" }: { image: string; size?: keyof typeof sizes }) {
  const { box, image: pixels } = sizes[size];
  return (
    <span className={`flex shrink-0 items-center justify-center bg-produce ${box}`}>
      <Image src={image} alt="" width={pixels} height={pixels} />
    </span>
  );
}
