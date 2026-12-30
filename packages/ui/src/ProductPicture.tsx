import { PictureIcon } from "./icons";

const sizes = {
  small: { box: "size-[30px] rounded-lg", icon: "size-4" },
  medium: { box: "size-11 rounded-[10px]", icon: "size-5" },
  large: { box: "size-16 rounded-[10px]", icon: "size-7" },
  /** As large as the box around it. */
  card: { box: "size-full rounded-[10px]", icon: "size-10" },
};

// The largest size. It keeps the space free until a photo is there.
const PIXELS = 112;

interface Props {
  /** Null while an item has no photo. */
  photoUrl: string | null | undefined;
  size?: keyof typeof sizes;
}

// Many photos have a white background. Multiply lets the tile colour show through it.
/** The photo fills the whole tile, and what does not fit is cut off. Decorative: the product name is always written nearby. */
export function ProductPicture({ photoUrl, size = "medium" }: Props) {
  const { box, icon } = sizes[size];
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden bg-produce text-control ${box}`}>
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Photos come from the API's own storage, already small.
        <img src={photoUrl} alt="" width={PIXELS} height={PIXELS} className="size-full object-cover mix-blend-multiply" />
      ) : (
        <PictureIcon className={icon} />
      )}
    </span>
  );
}
