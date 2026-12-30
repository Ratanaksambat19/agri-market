"use client";

import { Suspense, useState } from "react";
import { SegmentedTabs, useTabParam } from "../src";
import { Example } from "./Example";
import { LONG_ENGLISH, LONG_KHMER } from "./samples";

const methods = [{ value: "all", label: "ទាំងអស់" }, { value: "cash", label: "សាច់ប្រាក់" }, { value: "khqr", label: "KHQR" }];
const long = [{ value: "a", label: "A" }, { value: "b", label: LONG_KHMER }, { value: "c", label: LONG_ENGLISH }];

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

function Tabs({ label, tabs }: { label: string; tabs: typeof methods }) {
  const [value, setValue] = useState(tabs[1].value);
  return <SegmentedTabs label={label} value={value} onChange={setValue} tabs={tabs} />;
}

export function SegmentedTabsGallery() {
  return (
    <>
      <Example name="Two, kept in the address. Leave this page and come back"><Suspense><InAddress /></Suspense></Example>
      <Example name="Three"><Tabs label="Three" tabs={methods} /></Example>
      <Example name="Three, with long text"><Tabs label="Long" tabs={long} /></Example>
    </>
  );
}
