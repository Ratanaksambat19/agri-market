"use client";

import { useId, useState } from "react";
import { ChoiceCard } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_KHMER } from "./samples";

export function ChoiceCardGallery() {
  const name = useId();
  const [chosen, setChosen] = useState(0);
  return (
    <Example name="One can be chosen">
      {[KHMER, LONG_KHMER].map((text, index) => (
        <ChoiceCard key={text} name={name} checked={chosen === index} onChange={() => setChosen(index)}>
          <span>{text}</span>
        </ChoiceCard>
      ))}
    </Example>
  );
}
