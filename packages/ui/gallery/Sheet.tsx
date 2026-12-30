"use client";

import { useState } from "react";
import { Button, Card, CheckRow, Sheet, TextField } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_KHMER, PHOTO } from "./samples";

type Name = "short" | "long" | "text" | "fields" | "drawer";

export function SheetGallery() {
  const [open, setOpen] = useState<Name | null>(null);
  const [over, setOver] = useState(false);
  const [note, setNote] = useState("");
  const [ticked, setTicked] = useState(false);
  const close = () => setOpen(null);
  const cards = Array.from({ length: 20 }, (_, index) => <Card key={index}>ទំនិញ {index + 1}</Card>);
  const buttons: [Name, string][] = [
    ["short", "Short"],
    ["long", "Long, scrolls inside"],
    ["text", "Long text"],
    ["fields", "Fields, and a sheet over it"],
    ["drawer", "Drawer"],
  ];
  return (
    <Example name="Swipe down, tap outside, or go back to close">
      {buttons.map(([name, label]) => <Button key={name} onClick={() => setOpen(name)}>{label}</Button>)}
      <Sheet open={open === "short"} title="ចាប់ផ្ដើមកន្ត្រកថ្មី?" onClose={close}><Button onClick={close}>បិទ</Button></Sheet>
      <Sheet open={open === "long"} title="ទំនិញទាំងអស់" onClose={close}>{cards}</Sheet>
      <Sheet open={open === "text"} title={LONG_KHMER} onClose={close}><p>{`${LONG_KHMER} `.repeat(12)}</p></Sheet>
      <Sheet open={open === "fields"} title="ព័ត៌មាន" onClose={close}>
        <TextField label="ចំណាំ" value={note} onChange={setNote} />
        <CheckRow photoUrl={PHOTO} name={KHMER} checked={ticked} onChange={setTicked} />
        <Button onClick={() => setOver(true)}>Open another sheet</Button>
        <Button
          variant="secondary"
          onClick={() => {
            close();
            setOver(true);
          }}
        >
          Change to another sheet
        </Button>
      </Sheet>
      <Sheet open={over} title="ម៉ោងបិទ" onClose={() => setOver(false)}><Button onClick={() => setOver(false)}>បិទ</Button></Sheet>
      <Sheet drawer open={open === "drawer"} title="ម៉ឺនុយ" onClose={close}>{cards}</Sheet>
    </Example>
  );
}
