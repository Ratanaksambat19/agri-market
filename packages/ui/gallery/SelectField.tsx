"use client";

import { useState } from "react";
import { SelectField } from "../src";
import { Example } from "./Example";
import { LONG_ENGLISH, LONG_KHMER } from "./samples";

const options = [
  { value: "1", label: "កំពង់ធំ" },
  { value: "2", label: "បាត់ដំបង" },
  { value: "3", label: "ត្បូងឃ្មុំ" },
  { value: "4", label: LONG_KHMER },
  { value: "5", label: LONG_ENGLISH },
];

export function SelectFieldGallery() {
  const [first, setFirst] = useState("");
  const [value, setValue] = useState("3");
  return (
    <>
      <Example name={`nothing chosen at first. value: "${first}"`}><SelectField label="ខេត្ត" value={first} onChange={setFirst} options={options} /></Example>
      <Example name="chosen"><SelectField label="ខេត្ត" value={value} onChange={setValue} options={options} /></Example>
      <Example name="empty, with an error"><SelectField label="ខេត្ត" value="" onChange={() => {}} options={options} error="សូមជ្រើសរើសខេត្ត។" /></Example>
      <Example name="long text"><SelectField label={LONG_KHMER} value="4" onChange={() => {}} options={options} error={LONG_KHMER} /></Example>
    </>
  );
}
