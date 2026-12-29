import type { ReactNode } from "react";
import { AlertIcon } from "./icons";

/** Link it to its field: the field's aria-describedby is this id. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm/normal font-medium text-danger">
      <AlertIcon className="size-4" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/** The box of a text, number or select field. No font size here: base.css keeps it at 16 px or more. */
export const fieldBox = "w-full rounded-button border border-control bg-white px-3 aria-invalid:border-danger";

/** The aria-describedby of a field in a FieldFrame. */
export const describedBy = (id: string, error?: string, help?: string) =>
  [error && `${id}-error`, help && `${id}-help`].filter(Boolean).join(" ") || undefined;

/** The label above a field, and the error and help below it. */
export function FieldFrame({ id, label, error, help, children }: { id: string; label: string; error?: string; help?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold break-words">{label}</label>
      {children}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      {help && <p id={`${id}-help`} className="mt-1.5 text-sm/normal break-words text-muted">{help}</p>}
    </div>
  );
}
