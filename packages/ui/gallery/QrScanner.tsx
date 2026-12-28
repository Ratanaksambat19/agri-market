"use client";

import { useState } from "react";
import { Button, QrScanner } from "../src";
import { Example } from "./Example";

export function QrScannerGallery() {
  const [active, setActive] = useState(false);
  const [result, setResult] = useState("nothing yet");
  return (
    <Example name={`Result: ${result}`}>
      <QrScanner active={active} onCode={(text) => setResult(`code ${text}`)} onProblem={(problem) => setResult(`problem ${problem}`)} />
      <Button onClick={() => setActive(!active)}>{active ? "Turn off" : "Turn on"}</Button>
    </Example>
  );
}
