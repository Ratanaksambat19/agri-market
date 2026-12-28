"use client";

import { useState } from "react";
import { Card, matches, SearchField } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

const names = ["ត្រកួន", "សណ្ដែកកួរ", "ត្រសក់", "ល្ពៅ", "Morning glory", "Pumpkin", LONG_KHMER];

export function SearchFieldGallery() {
  const [search, setSearch] = useState("");
  return (
    <Example name="Filters the list below">
      <SearchField label="ស្វែងរកទំនិញ" value={search} onChange={setSearch} />
      {names.filter((name) => matches(name, search)).map((name) => <Card key={name}>{name}</Card>)}
    </Example>
  );
}
