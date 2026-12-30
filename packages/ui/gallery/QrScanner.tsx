"use client";

import { useState } from "react";
import { Button, QrScanner } from "../src";
import { Example } from "./Example";

export function QrScannerGallery() {
  const [active, setActive] = useState(false);
  const [results, setResults] = useState<string[]>([]);
  const add = (result: string) => setResults((before) => [...before, result]);
  return (
    <>
      <Example name="Shows a code or a problem once. Turn it off and on for the next one. For denied, block the camera in the browser. For insecure, open this page with http and the network address">
        <QrScanner active={active} onCode={(text) => add(`code ${text}`)} onProblem={(problem) => add(`problem ${problem}`)} />
        <Button variant={active ? "secondary" : "primary"} onClick={() => setActive(!active)}>{active ? "Turn off" : "Turn on"}</Button>
        <ol aria-label="Results" className="list-decimal pl-6 wrap-anywhere">
          {results.map((result, index) => <li key={index}>{result}</li>)}
        </ol>
      </Example>
      <Example name="off"><QrScanner active={false} onCode={() => {}} onProblem={() => {}} /></Example>
    </>
  );
}
