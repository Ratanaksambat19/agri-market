"use client";

import { useState } from "react";
import { SelectField } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

const options = [{ value: "1", label: "កំពង់ធំ" }, { value: "2", label: "បាត់ដំបង" }, { value: "3", label: LONG_KHMER }];

export function SelectFieldGallery() {
  const [value, setValue] = useState("");
  return (
    <>
      <Example name="nothing chosen at first"><SelectField label="ខេត្ត" value={value} onChange={setValue} options={options} /></Example>
      <Example name="error, long text"><SelectField label={LONG_KHMER} value="3" onChange={() => {}} options={options} error={LONG_KHMER} /></Example>
    </>
  );
}
