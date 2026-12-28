import { PictureIcon } from "./icons";

const sizes = {
  small: { box: "size-[30px] rounded-lg", image: "size-7", icon: "size-4" },
  medium: { box: "size-11 rounded-[10px]", image: "size-10", icon: "size-5" },
  large: { box: "size-16 rounded-[10px]", image: "size-[58px]", icon: "size-7" },
  card: { box: "", image: "size-28", icon: "size-10" },
};

// The largest size. It keeps the space free until a photo is there.
const PIXELS = 112;

interface Props {
  /** Null while an item has no photo. */
  photoUrl: string | null | undefined;
  size?: keyof typeof sizes;
}

// The photos have a white background. Multiply lets the tile colour show through it.
/** Decorative: the product name is always written nearby. */
export function ProductPicture({ photoUrl, size = "medium" }: Props) {
  const { box, image, icon } = sizes[size];
  return (
    <span className={`flex shrink-0 items-center justify-center bg-produce ${box}`}>
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Photos come from the API's own storage, already small.
        <img src={photoUrl} alt="" width={PIXELS} height={PIXELS} className={`object-contain mix-blend-multiply ${image}`} />
      ) : (
        <span className={`flex items-center justify-center text-control ${image}`}>
          <PictureIcon className={icon} />
        </span>
      )}
    </span>
  );
}
