"use client";

import { useState } from "react";
import { TextField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_ENGLISH, LONG_KHMER } from "./samples";

const ERROR = "សូមបញ្ចូលឈ្មោះទំនិញ។";
const HELP = "បុគ្គលិកហៅលេខនេះ តែពេលមិនអាចផ្ញើសារបាន។";

export function TextFieldGallery() {
  const [name, setName] = useState(KHMER);
  const [empty, setEmpty] = useState("");
  const [phone, setPhone] = useState("");
  const [long, setLong] = useState(LONG_KHMER);
  return (
    <>
      <Example name="The lower vowel must be fully visible. Enter does nothing"><TextField label="ឈ្មោះទំនិញ" value={name} onChange={setName} /></Example>
      <Example name="empty, with an error"><TextField label="ឈ្មោះទំនិញ" placeholder={KHMER} value={empty} onChange={setEmpty} error={ERROR} /></Example>
      <Example name="tel, placeholder and help">
        <TextField type="tel" label="លេខទូរសព្ទ" placeholder="012 345 678" help={HELP} value={phone} onChange={setPhone} />
      </Example>
      <Example name="tel, error and help">
        <TextField type="tel" label="លេខទូរសព្ទ" error="លេខនេះមិនត្រឹមត្រូវទេ។" help={HELP} value="012 34" onChange={() => {}} />
      </Example>
      <Example name="username and password">
        <div className="flex flex-col gap-4">
          <TextField type="username" label="ឈ្មោះអ្នកប្រើ" value={empty} onChange={setEmpty} />
          <TextField type="password" label="ពាក្យសម្ងាត់" value={phone} onChange={setPhone} />
        </div>
      </Example>
      <Example name="long text, everywhere">
        <TextField label={LONG_KHMER} value={long} onChange={setLong} error={LONG_KHMER} help={LONG_ENGLISH} />
      </Example>
      <Example name="one long word"><TextField label={"Kampong".repeat(8)} value={"Kampong".repeat(8)} onChange={() => {}} error={"Kampong".repeat(8)} /></Example>
    </>
  );
}
