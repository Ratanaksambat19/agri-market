"use client";

import { useState } from "react";
import { TextField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_KHMER } from "./samples";

export function TextFieldGallery() {
  const [name, setName] = useState(KHMER);
  const [phone, setPhone] = useState("");
  return (
    <>
      <Example name="The lower vowel must be fully visible"><TextField label="ឈ្មោះទំនិញ" value={name} onChange={setName} /></Example>
      <Example name="tel, placeholder and help">
        <TextField type="tel" label="លេខទូរសព្ទ" placeholder="012 345 678" help="បុគ្គលិកហៅលេខនេះ តែពេលមិនអាចផ្ញើសារបាន។" value={phone} onChange={setPhone} />
      </Example>
      <Example name="error, long text"><TextField label={LONG_KHMER} value={LONG_KHMER} onChange={() => {}} error={LONG_KHMER} /></Example>
    </>
  );
}
