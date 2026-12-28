"use client";

import { useState } from "react";
import { Card, PullToRefresh } from "../src";
import { Example } from "./Example";
import { wait } from "./samples";

export function PullToRefreshGallery() {
  const [count, setCount] = useState(0);
  return (
    <PullToRefresh onRefresh={() => wait(1500).then(() => setCount((before) => before + 1))}>
      <Example name={`Pull down from the top. Refreshed: ${count}`}>
        {Array.from({ length: 12 }, (_, index) => <Card key={index}>ការលក់ {index + 1}</Card>)}
      </Example>
    </PullToRefresh>
  );
}
