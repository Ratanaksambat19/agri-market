import { FieldError } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

export function FieldErrorGallery() {
  return (
    <>
      <Example name="short"><FieldError id="gallery-error">Enter a name.</FieldError></Example>
      <Example name="long"><FieldError id="gallery-error-long">{LONG_KHMER}</FieldError></Example>
    </>
  );
}
