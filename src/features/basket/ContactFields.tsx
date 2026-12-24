"use client";

import { useId, type Ref } from "react";
import { ChoiceCard } from "@/components/ChoiceCard";
import { AlertIcon } from "@/components/icons";
import { QueryState } from "@/components/QueryState";
import { useDropoffPoints } from "@/lib/api/hooks";
import { t } from "@/lib/i18n";
import { useBasket } from "./store";

// Used by the basket and the profile. Both edit the same saved values.
// Ids are generated because Next.js keeps earlier screens mounted.

export function PointField({ label, error, ref }: { label: string; error?: boolean; ref?: Ref<HTMLFieldSetElement> }) {
  const id = useId();
  const points = useDropoffPoints();
  const { dropoffPointId, setContact } = useBasket();
  return (
    <fieldset ref={ref} className="mt-3.5" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-2.5 text-[17px] font-semibold">{label}</legend>
      <QueryState query={points} skeleton={["h-15", "h-15"]}>
        {(all) => (
          <div className="flex flex-col gap-3">
            {all.map((point) => (
              <ChoiceCard
                key={point.id}
                name={id}
                checked={dropoffPointId === point.id}
                onChange={() => setContact({ dropoffPointId: point.id })}
              >
                <span>
                  <span className="block font-semibold">{point.name}</span>
                  <span className="block text-sm text-muted">
                    {t("basket.pointDetails", { address: point.address, hours: point.hours })}
                  </span>
                </span>
              </ChoiceCard>
            ))}
          </div>
        )}
      </QueryState>
      {error && <FieldError id={`${id}-error`}>{t("basket.pointError")}</FieldError>}
    </fieldset>
  );
}

export function PhoneField({ error, onBlur, ref }: { error: boolean; onBlur?: () => void; ref?: Ref<HTMLInputElement> }) {
  const id = useId();
  const { phone, setContact } = useBasket();
  return (
    <>
      <label htmlFor={id} className="mt-3 mb-1.5 block text-[15px] font-semibold">
        {t("basket.phone")}
      </label>
      <input
        ref={ref}
        id={id}
        type="tel"
        autoComplete="tel"
        required
        value={phone}
        onChange={(event) => setContact({ phone: event.target.value })}
        onBlur={onBlur}
        aria-invalid={error}
        aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
        className="h-12 w-full rounded-button border border-control bg-white px-3 aria-invalid:border-danger"
      />
      {error && <FieldError id={`${id}-error`}>{t("basket.phoneError")}</FieldError>}
      <p id={`${id}-help`} className="mt-2.5 text-sm leading-5 text-muted">{t("basket.phoneHelp")}</p>
    </>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-danger">
      <AlertIcon className="size-4" />
      {children}
    </p>
  );
}
