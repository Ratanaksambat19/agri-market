import { FieldError } from "../src";
import { Example } from "./Example";
import { LONG_ENGLISH, LONG_KHMER } from "./samples";

export function FieldErrorGallery() {
  return (
    <>
      <Example name="short"><FieldError id="gallery-error">សូមបញ្ចូលឈ្មោះទំនិញ។</FieldError></Example>
      <Example name="long"><FieldError id="gallery-error-khmer">{LONG_KHMER}</FieldError></Example>
      <Example name="long, English"><FieldError id="gallery-error-english">{LONG_ENGLISH}</FieldError></Example>
      <Example name="one long word"><FieldError id="gallery-error-word">{"Kampong".repeat(8)}</FieldError></Example>
    </>
  );
}
