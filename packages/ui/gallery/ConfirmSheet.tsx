"use client";

import { useState } from "react";
import { Button, ConfirmSheet } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

export function ConfirmSheetGallery() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Example name="Opens from a button">
      <Button onClick={() => setOpen(true)}>Open</Button>
      <ConfirmSheet
        open={open}
        title="លុបសេចក្ដីព្រាងនេះ?"
        onClose={close}
        confirm={<Button onClick={close}>លុប</Button>}
        cancelLabel="រក្សាទុក"
      >
        <p>{LONG_KHMER}</p>
      </ConfirmSheet>
    </Example>
  );
}
