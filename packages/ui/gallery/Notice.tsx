"use client";

import { useState } from "react";
import { Button, Notice } from "../src";
import { Example } from "./Example";
import { LONG_ENGLISH, LONG_KHMER } from "./samples";

export function NoticeGallery() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Example name="info, short"><Notice tone="info">អ្នកអាចបង់ប្រាក់នៅពេលមកទទួល។</Notice></Example>
      <Example name="info with title"><Notice tone="info" title="ចំណាំ">{LONG_KHMER}</Notice></Example>
      <Example name="info, English"><Notice tone="info">{LONG_ENGLISH}</Notice></Example>
      <Example name="warning, short"><Notice tone="warning">ទំនិញខ្លះអស់ហើយ</Notice></Example>
      <Example name="warning with a long title"><Notice tone="warning" title={LONG_KHMER}>{LONG_KHMER}</Notice></Example>
      <Example name="warning with a list">
        <Notice tone="warning" title="ទំនិញខ្លះអស់ហើយ">
          <ul className="mt-1 list-disc pl-5">
            <li>ត្រកួន៖ នៅសល់ 2 គីឡូ</li>
            <li>{LONG_KHMER}</li>
          </ul>
        </Notice>
      </Example>
      <Example name="a warning that comes later is read out">
        <Button onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}</Button>
        {shown && <Notice tone="warning">ការលក់នេះទើបតែបិទ</Notice>}
      </Example>
    </>
  );
}
