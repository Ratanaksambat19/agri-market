"use client";

import { useState } from "react";
import { Card, CheckRow, NumberField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_KHMER, PHOTO } from "./samples";

type Item = { photoUrl: string | null; name: string; detail?: string; detail2?: string; size?: "small" | "large" };

function Tickable({ start, ...item }: Item & { start: boolean }) {
  const [checked, setChecked] = useState(start);
  const [kg, setKg] = useState<number | null>(40);
  return (
    <Card>
      <CheckRow
        {...item}
        checked={checked}
        onChange={setChecked}
        end={<NumberField compact label={item.name} suffix="គីឡូ" value={kg} onChange={setKg} />}
      />
    </Card>
  );
}

export function CheckRowGallery() {
  const [checked, setChecked] = useState(false);
  return (
    <>
      <Example name="Tapping the number never ticks the row. A ticked row has no other colour">
        <Tickable start photoUrl={PHOTO} name={KHMER} detail="3,000 ៛/គីឡូ" />
        <Tickable start={false} photoUrl={PHOTO} name="Morning glory" detail="3,000 ៛/គីឡូ" />
      </Example>
      <Example name="nothing at the end"><Card><CheckRow photoUrl={PHOTO} name={KHMER} checked={checked} onChange={setChecked} /></Card></Example>
      <Example name="large, two details">
        <Tickable start size="large" photoUrl={PHOTO} name={KHMER} detail="3,000 ៛/គីឡូ" detail2="នៅសល់ 22 គីឡូ" />
      </Example>
      <Example name="no photo, and a photo that cannot load">
        <Tickable start={false} photoUrl={null} name={KHMER} detail="3,000 ៛/គីឡូ" />
        <Tickable start photoUrl="data:image/png;base64,broken" name={KHMER} detail="3,000 ៛/គីឡូ" />
      </Example>
      <Example name="long text"><Tickable start={false} photoUrl={null} name={LONG_KHMER} detail={LONG_KHMER} /></Example>
    </>
  );
}
