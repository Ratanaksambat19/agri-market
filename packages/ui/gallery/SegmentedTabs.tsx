"use client";

import { Suspense, useState } from "react";
import { SegmentedTabs, useTabParam } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

function InAddress() {
  const [tab, setTab] = useTabParam("tab", ["item", "buyer"]);
  return (
    <SegmentedTabs
      label="Orders"
      value={tab}
      onChange={setTab}
      tabs={[{ value: "item", label: "តាមទំនិញ" }, { value: "buyer", label: "តាមអ្នកទិញ" }]}
    />
  );
}

export function SegmentedTabsGallery() {
  const [value, setValue] = useState("b");
  return (
    <>
      <Example name="Two, kept in the address"><Suspense><InAddress /></Suspense></Example>
      <Example name="Three, with long text">
        <SegmentedTabs label="Three" value={value} onChange={setValue} tabs={[{ value: "a", label: "A" }, { value: "b", label: LONG_KHMER }, { value: "c", label: "C" }]} />
      </Example>
    </>
  );
}
