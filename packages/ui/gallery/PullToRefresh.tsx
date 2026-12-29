"use client";

import { useState } from "react";
import { Button, Card, PullToRefresh } from "../src";
import { Example } from "./Example";
import { LONG_KHMER, wait } from "./samples";

const kinds = {
  works: () => wait(1500),
  fails: () => wait(1500).then(() => Promise.reject(new Error("No connection"))),
  "ends at once": () => Promise.resolve(),
  "never ends": () => wait(1e9),
};
type Kind = keyof typeof kinds;

export function PullToRefreshGallery() {
  const [kind, setKind] = useState<Kind>("works");
  const [count, setCount] = useState(0);
  return (
    <PullToRefresh
      onRefresh={() => {
        setCount((before) => before + 1);
        return kinds[kind]();
      }}
    >
      <Example name={`Pull down from the top. Refreshed: ${count}. The next refresh:`}>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(kinds) as Kind[]).map((one) => (
            <Button key={one} variant={one === kind ? "primary" : "secondary"} onClick={() => setKind(one)}>{one}</Button>
          ))}
        </div>
        <Card>{LONG_KHMER}</Card>
        {Array.from({ length: 40 }, (_, index) => <Card key={index}>ការលក់ {index + 1}</Card>)}
      </Example>
    </PullToRefresh>
  );
}
