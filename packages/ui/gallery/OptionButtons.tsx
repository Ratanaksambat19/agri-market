"use client";

import { useState } from "react";
import { OptionButtons } from "../src";
import { Example } from "./Example";
import { LONG_ENGLISH, LONG_KHMER } from "./samples";

type Options = { value: string; label: string }[];
const methods: Options = [{ value: "CASH", label: "សាច់ប្រាក់" }, { value: "KHQR", label: "KHQR" }];
const times: Options = ["12:00", "13:00", "14:00", "15:00", "16:00", "17:00"].map((time) => ({ value: time, label: time }));
const long: Options = [{ value: "a", label: LONG_KHMER }, { value: "b", label: "ខ្លី" }, { value: "c", label: LONG_ENGLISH }];

function Choice({ label, columns, options, start = null }: { label: string; columns: 2 | 3; options: Options; start?: string | null }) {
  const [value, setValue] = useState(start);
  return <OptionButtons label={label} columns={columns} value={value} onChange={setValue} options={options} />;
}

export function OptionButtonsGallery() {
  return (
    <>
      <Example name="2 columns, nothing chosen at first"><Choice label="វិធីបង់ប្រាក់" columns={2} options={methods} /></Example>
      <Example name="2 columns, one chosen"><Choice label="វិធីបង់ប្រាក់" columns={2} options={methods} start="KHQR" /></Example>
      <Example name="3 columns, two rows"><Choice label="ម៉ោងបិទ" columns={3} options={times} start="15:00" /></Example>
      <Example name="2 columns, long text"><Choice label={LONG_KHMER} columns={2} options={long} start="a" /></Example>
      <Example name="3 columns, long text"><Choice label={LONG_KHMER} columns={3} options={long} /></Example>
    </>
  );
}
