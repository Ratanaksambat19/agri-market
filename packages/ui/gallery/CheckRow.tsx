"use client";

import { useState } from "react";
import { Card, CheckRow, NumberField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_KHMER, PHOTO } from "./samples";

export function CheckRowGallery() {
  const [checked, setChecked] = useState(true);
  const [kg, setKg] = useState<number | null>(40);
  return (
    <>
      <Example name="Tapping the number never ticks the row">
        <Card>
          <CheckRow
            photoUrl={PHOTO}
            name={KHMER}
            detail="3,000 ៛/គីឡូ"
            checked={checked}
            onChange={setChecked}
            end={<NumberField compact label={KHMER} suffix="គីឡូ" value={kg} onChange={setKg} />}
          />
        </Card>
      </Example>
      <Example name="not ticked, no photo, long text">
        <Card>
          <CheckRow photoUrl={null} name={LONG_KHMER} detail={LONG_KHMER} checked={false} onChange={() => {}} end="40" />
        </Card>
      </Example>
    </>
  );
}
