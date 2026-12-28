"use client";

import { useState } from "react";
import { OptionButtons } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

const times = ["14:00", "15:00", "16:00", "17:00"].map((time) => ({ value: time, label: time }));

export function OptionButtonsGallery() {
  const [method, setMethod] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>("15:00");
  return (
    <>
      <Example name="2 columns, nothing chosen at first">
        <OptionButtons
          label="វិធីបង់ប្រាក់"
          columns={2}
          value={method}
          onChange={setMethod}
          options={[{ value: "CASH", label: "សាច់ប្រាក់" }, { value: "KHQR", label: "KHQR" }]}
        />
      </Example>
      <Example name="3 columns"><OptionButtons label="ម៉ោងបិទ" columns={3} value={time} onChange={setTime} options={times} /></Example>
      <Example name="long text">
        <OptionButtons label={LONG_KHMER} columns={2} value="a" onChange={() => {}} options={[{ value: "a", label: LONG_KHMER }, { value: "b", label: "B" }]} />
      </Example>
    </>
  );
}
