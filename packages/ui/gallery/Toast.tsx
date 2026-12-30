"use client";

import { Button, showToast } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

/** The app draws <Toast /> once, so it is not drawn here. */
export function ToastGallery() {
  return (
    <Example name="Shows for 4 seconds">
      <Button onClick={() => showToast("បានរក្សាទុក")}>Short</Button>
      <Button onClick={() => showToast("ការលក់នេះបានបើករួចហើយ", "warning")}>Warning</Button>
      <Button onClick={() => showToast("សេចក្តីព្រាងនេះត្រូវបានលុប", "error")}>Error</Button>
      <Button onClick={() => showToast(LONG_KHMER)}>Long</Button>
    </Example>
  );
}
