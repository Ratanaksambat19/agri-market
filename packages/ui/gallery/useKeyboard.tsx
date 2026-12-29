"use client";

import { useState } from "react";
import { BasketIcon, Button, ListIcon, ScreenLayout, TabBar, TextField, useKeyboard } from "../src";
import { Example } from "./Example";

const tabs = [
  { id: "sales", href: "#", label: "ការលក់", Icon: BasketIcon },
  { id: "items", href: "#", label: "ទំនិញ", Icon: ListIcon },
];

/** A whole screen, because the keyboard only moves whole screens. */
function LongForm({ onClose }: { onClose: () => void }) {
  const [texts, setTexts] = useState<string[]>([]);
  return (
    <div className="fixed inset-0 z-10 bg-line">
      <ScreenLayout
        title="ទម្រង់វែង"
        bottom={<Button onClick={onClose}>រក្សាទុក</Button>}
        tabs={<TabBar label="Form" tabs={tabs} current="sales" />}
      >
        <div className="flex flex-col gap-4">
          {Array.from({ length: 12 }, (_, index) => (
            <TextField
              key={index}
              label={`ឈ្មោះ ${index + 1}`}
              value={texts[index] ?? ""}
              onChange={(text) => setTexts(Object.assign([...texts], { [index]: text }))}
            />
          ))}
        </div>
      </ScreenLayout>
    </div>
  );
}

export function UseKeyboardGallery() {
  const { open, height } = useKeyboard();
  const [text, setText] = useState("");
  const [form, setForm] = useState(false);
  return (
    <>
      <Example name={`On a phone, tap the field. Open: ${open}, height: ${height} px`}>
        <TextField label="ឈ្មោះ" value={text} onChange={setText} />
      </Example>
      <Example name="A whole screen: tap the last field. The button stays above the keyboard, and the tabs hide">
        <Button onClick={() => setForm(true)}>បើកទម្រង់វែង</Button>
        {form && <LongForm onClose={() => setForm(false)} />}
      </Example>
    </>
  );
}
