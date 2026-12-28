"use client";

import { useState } from "react";
import { Button, ButtonLink, PlusIcon } from "../src";
import { Example } from "./Example";
import { LONG_KHMER, wait } from "./samples";

export function ButtonGallery() {
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState(0);

  async function send() {
    setCount((before) => before + 1);
    setLoading(true);
    await wait(2000);
    setLoading(false);
  }

  return (
    <>
      <Example name="primary"><Button>បន្ត</Button></Example>
      <Example name="secondary"><Button variant="secondary">បោះបង់</Button></Example>
      <Example name="icon"><Button icon={<PlusIcon className="size-5" />}>បង្កើតការលក់</Button></Example>
      <Example name="disabled">
        <Button disabled>បន្ត</Button>
        <Button variant="secondary" disabled>បោះបង់</Button>
      </Example>
      <Example name="loading">
        <Button loading>បន្ត</Button>
        <Button variant="secondary" loading>បោះបង់</Button>
      </Example>
      <Example name={`Tap ten times quickly. Sent: ${count}`}><Button loading={loading} onClick={send}>ផ្ញើ</Button></Example>
      <Example name="long text"><Button icon={<PlusIcon className="size-5" />}>{LONG_KHMER}</Button></Example>
      <Example name="ButtonLink"><ButtonLink href="#">See all</ButtonLink></Example>
    </>
  );
}
