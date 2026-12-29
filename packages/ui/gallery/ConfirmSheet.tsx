"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ConfirmSheet, GO_BACK, TextField, useBackGuard } from "../src";
import { Example } from "./Example";
import { LONG_KHMER, wait } from "./samples";

const NEXT = "/dev/ui/Card";

/** What a screen does when the server has answered. */
type After = "close" | "close and open" | "open" | "replace" | "still saving, open";
const examples: { name: string; text: string; after: After }[] = [
  { name: "Short", text: "មិនអាចយកមកវិញបានទេ។", after: "close" },
  { name: "Long text, the buttons stay", text: `${LONG_KHMER} `.repeat(12), after: "close" },
  { name: "Then closes and opens a page", text: LONG_KHMER, after: "close and open" },
  { name: "Then opens a page", text: LONG_KHMER, after: "open" },
  { name: "Then opens a page, and forgets to stop saving", text: LONG_KHMER, after: "still saving, open" },
  { name: "Then replaces this page", text: LONG_KHMER, after: "replace" },
];

/** What a form does with useBackGuard. */
function UnsavedChanges() {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  useBackGuard(note !== "", () => setAsking(true));
  function leave() {
    setAsking(false);
    setNote("");
    router.replace("/dev/ui", GO_BACK);
  }
  return (
    <Example name="Write something, then use the phone's back button">
      <TextField label="ចំណាំ" value={note} onChange={setNote} />
      <ConfirmSheet
        open={asking}
        title="ចាកចេញដោយមិនរក្សាទុក?"
        onClose={() => setAsking(false)}
        confirm={<Button onClick={leave}>ចាកចេញ</Button>}
        cancelLabel="នៅទីនេះ"
      >
        <p>អ្វីដែលអ្នកបានសរសេរនឹងបាត់។</p>
      </ConfirmSheet>
    </Example>
  );
}

function Confirms() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [{ text, after }, setExample] = useState(examples[0]);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await wait(1500);
    if (!after.startsWith("still")) setSaving(false);
    if (after.startsWith("close")) setOpen(false);
    if (after.endsWith("open")) router.push(NEXT);
    if (after === "replace") router.replace(NEXT);
  }

  return (
    <Example name="Nothing closes it while it is saving">
      {examples.map((example) => (
        <Button
          key={example.name}
          onClick={() => {
            setExample(example);
            setOpen(true);
          }}
        >
          {example.name}
        </Button>
      ))}
      <ConfirmSheet
        open={open}
        title="លុបសេចក្ដីព្រាងនេះ?"
        onClose={() => setOpen(false)}
        confirm={<Button loading={saving} onClick={save}>លុប</Button>}
        cancelLabel="រក្សាទុក"
      >
        <p>{text}</p>
      </ConfirmSheet>
    </Example>
  );
}

export function ConfirmSheetGallery() {
  return (
    <>
      <Confirms />
      <UnsavedChanges />
    </>
  );
}
