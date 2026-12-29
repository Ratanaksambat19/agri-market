"use client";

import { useState } from "react";
import { Card, NumberField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_KHMER } from "./samples";

const ERROR = "សូមបញ្ចូលចំនួនធំជាង 0។";

export function NumberFieldGallery() {
  const [price, setPrice] = useState<number | null>(3000);
  const [kg, setKg] = useState<number | null>(40);
  const [none, setNone] = useState<number | null>(null);
  return (
    <>
      <Example name={`value: ${price}. Paste 3 000៛, or type ៣០០០ or 2.5`}>
        <NumberField label="តម្លៃ" suffix="៛" value={price} onChange={setPrice} />
      </Example>
      <Example name="max 100"><NumberField label="បរិមាណ" suffix="គីឡូ" max={100} value={kg} onChange={setKg} /></Example>
      <Example name="empty, with an error"><NumberField label="តម្លៃ" suffix="៛" error={ERROR} value={none} onChange={setNone} /></Example>
      <Example name="long text and a large number">
        <NumberField label={LONG_KHMER} error={LONG_KHMER} suffix="៛/គីឡូ" value={1234567890} onChange={() => {}} />
      </Example>
      <Example name="compact, in a list">
        <Card className="flex flex-col gap-3 p-3.5">
          {[kg, 0, 12345, null].map((value, index) => (
            <div key={index} className="flex items-center gap-3">
              <span className="min-w-0 flex-1">{KHMER}</span>
              <NumberField
                compact
                label={KHMER}
                suffix="គីឡូ"
                error={value === null ? ERROR : undefined}
                value={value}
                onChange={index === 0 ? setKg : () => {}}
              />
            </div>
          ))}
        </Card>
      </Example>
    </>
  );
}
