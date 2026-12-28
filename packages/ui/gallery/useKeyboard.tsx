"use client";

import { TextField, useKeyboard } from "../src";
import { Example } from "./Example";

export function UseKeyboardGallery() {
  const { open, height } = useKeyboard();
  return (
    <Example name={`On a phone, tap the field. Open: ${open}, height: ${height} px`}>
      <TextField label="ឈ្មោះ" value="" onChange={() => {}} />
    </Example>
  );
}
