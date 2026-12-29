"use client";

import { useState } from "react";
import { Button, ButtonLink, PlusIcon } from "../src";
import { Example } from "./Example";
import { LONG_ENGLISH, LONG_KHMER, wait } from "./samples";

const TWO_LINES = "បានទទួលសាច់ប្រាក់ និងប្រគល់ទំនិញជូនអ្នកទិញរួច";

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
      <Example name="icon">
        <Button icon={<PlusIcon />}>បង្កើតការលក់</Button>
        <Button variant="secondary" icon={<PlusIcon />}>បង្កើតការលក់</Button>
      </Example>
      <Example name="disabled">
        <Button disabled>បន្ត</Button>
        <Button variant="secondary" disabled>បោះបង់</Button>
      </Example>
      <Example name="loading">
        <Button loading>បន្ត</Button>
        <Button variant="secondary" loading>បោះបង់</Button>
      </Example>
      <Example name={`Tap ten times quickly. The text never moves. Sent: ${count}`}>
        <Button loading={loading} onClick={send}>ផ្ញើ</Button>
        <Button loading={loading} onClick={send} icon={<PlusIcon />}>ផ្ញើ</Button>
        <Button loading={loading} onClick={send} variant="secondary">{TWO_LINES}</Button>
      </Example>
      <Example name="two side by side">
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary">បោះបង់</Button>
          <Button loading>រក្សាទុក</Button>
        </div>
      </Example>
      <Example name="two lines">
        <Button>{TWO_LINES}</Button>
        <Button loading>{TWO_LINES}</Button>
      </Example>
      <Example name="very long text">
        <Button icon={<PlusIcon />}>{LONG_KHMER}</Button>
        <Button loading>{LONG_ENGLISH}</Button>
        <Button>{"Kampong".repeat(8)}</Button>
      </Example>
      <Example name="ButtonLink">
        <ButtonLink href="#">មើលទាំងអស់</ButtonLink>
        <ButtonLink href="#" variant="secondary">{LONG_KHMER}</ButtonLink>
      </Example>
    </>
  );
}
