"use client";

import { useState } from "react";
import { NumberField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_KHMER } from "./samples";

export function NumberFieldGallery() {
  const [price, setPrice] = useState<number | null>(3000);
  const [kg, setKg] = useState<number | null>(40);
  const [none, setNone] = useState<number | null>(null);
  return (
    <>
      <Example name={`value: ${price}. Try to paste 3 000៛, or type ៣០០០`}>
        <NumberField label="តម្លៃ" suffix="៛" value={price} onChange={setPrice} />
      </Example>
      <Example name="max 100"><NumberField label="បរិមាណ" suffix="គីឡូ" max={100} value={kg} onChange={setKg} /></Example>
      <Example name="empty, with an error"><NumberField label={LONG_KHMER} error={LONG_KHMER} value={none} onChange={setNone} /></Example>
      <Example name="compact"><NumberField compact label={KHMER} suffix="គីឡូ" value={kg} onChange={setKg} /></Example>
    </>
  );
}
