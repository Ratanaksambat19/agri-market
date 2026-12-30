"use client";

import { useId, type RefObject } from "react";
import type { DropoffPoint } from "@agri/api";
import { ChoiceCard, FieldError, QueryState } from "@agri/ui";
import { t } from "@/lib/i18n";
import type { useDropoffPoints } from "@/queries/session";

interface Props {
  label: string;
  points: ReturnType<typeof useDropoffPoints>;
  chosen: DropoffPoint | undefined;
  onChoose: (id: string) => void;
  error?: string;
  /** The whole part, also while the points load. */
  ref?: RefObject<HTMLDivElement | null>;
}

export function PickupPoints({ label, points, chosen, onChoose, error, ref }: Props) {
  const id = useId();
  return (
    <div ref={ref} role="radiogroup" aria-labelledby={id} aria-describedby={error && `${id}-error`} aria-invalid={Boolean(error)}>
      <h2 id={id} className="mb-2.5 text-[17px] font-semibold">{label}</h2>
      <QueryState query={points} skeleton={["h-15", "h-15"]}>
        {(all) => (
          <div className="flex flex-col gap-3">
            {all.map((point) => (
              <ChoiceCard key={point.id} name={id} checked={point.id === chosen?.id} onChange={() => onChoose(point.id)}>
                <span className="min-w-0 break-words">
                  <span className="block font-semibold">{point.name}</span>
                  <span className="block text-sm/normal text-muted">
                    {t("checkout.pointDetails", { address: point.address, hours: point.hours })}
                  </span>
                </span>
              </ChoiceCard>
            ))}
          </div>
        )}
      </QueryState>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}
