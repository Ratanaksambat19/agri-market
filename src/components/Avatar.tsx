import type { Buyer } from "@/lib/api/types";

/** The Telegram photo. The first letter of the name shows when there is no photo, or it does not load. */
export function Avatar({ buyer, className }: { buyer: Buyer; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-bold text-white ${className}`}
    >
      {Array.from(buyer.name)[0]}
      {buyer.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- Telegram hosts it, already small
        <img src={buyer.photoUrl} alt="" className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}
