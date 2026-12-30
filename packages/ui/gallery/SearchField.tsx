"use client";

import { useState } from "react";
import { Card, matches, SearchField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_ENGLISH, LONG_KHMER } from "./samples";

const names = ["ត្រកួន", "សណ្ដែកកួរ", "ត្រសក់", "ត្រប់", "ល្ពៅ", "ប៉េងប៉ោះ", "Morning glory", "Long beans", "Pumpkin", LONG_KHMER];
/** As long as a full list. */
const rows = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, name: names[index % names.length] }));

export function SearchFieldGallery() {
  const [search, setSearch] = useState("");
  const [short, setShort] = useState(KHMER);
  const [long, setLong] = useState(LONG_KHMER);
  const found = rows.filter(({ name }) => matches(name, search));
  return (
    <>
      <Example name="with text"><SearchField label="ស្វែងរកទំនិញ" value={short} onChange={setShort} /></Example>
      <Example name="long text">
        <SearchField label="ស្វែងរកទំនិញ" value={long} onChange={setLong} />
        <SearchField label={LONG_ENGLISH} value="" onChange={() => {}} />
      </Example>
      <Example name={`Filters 100 rows. Found: ${found.length}`}>
        <SearchField label="ស្វែងរកទំនិញ" value={search} onChange={setSearch} />
        {found.map(({ id, name }) => <Card key={id}>{id}. {name}</Card>)}
      </Example>
    </>
  );
}
