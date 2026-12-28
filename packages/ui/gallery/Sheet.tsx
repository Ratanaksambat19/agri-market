"use client";

import { useState } from "react";
import { Button, Card, Sheet } from "../src";
import { Example } from "./Example";

export function SheetGallery() {
  const [open, setOpen] = useState<"short" | "long" | "drawer" | null>(null);
  const close = () => setOpen(null);
  const cards = Array.from({ length: 20 }, (_, index) => <Card key={index}>ទំនិញ {index + 1}</Card>);
  return (
    <Example name="Opens from a button">
      <Button onClick={() => setOpen("short")}>Short</Button>
      <Button onClick={() => setOpen("long")}>Long, scrolls inside</Button>
      <Button onClick={() => setOpen("drawer")}>Drawer</Button>
      <Sheet open={open === "short"} title="ចាប់ផ្ដើមកន្ត្រកថ្មី?" onClose={close}><Button onClick={close}>បិទ</Button></Sheet>
      <Sheet open={open === "long"} title="ទំនិញទាំងអស់" onClose={close}>{cards}</Sheet>
      <Sheet drawer open={open === "drawer"} title="ម៉ឺនុយ" onClose={close}>{cards}</Sheet>
    </Example>
  );
}
