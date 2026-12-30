"use client";

import { useState } from "react";
import { BasketIcon, Button, Card, headerButton, ListIcon, MenuIcon, PlusIcon, ScreenLayout, TabBar } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

const cards = Array.from({ length: 8 }, (_, index) => <Card key={index}>ទំនិញ {index + 1}</Card>);
const tabs = [
  { id: "sales", href: "#", label: "ការលក់", Icon: BasketIcon },
  { id: "items", href: "#", label: "ទំនិញ", Icon: ListIcon },
];

function AsksFirst() {
  const [asked, setAsked] = useState(0);
  return (
    <ScreenLayout
      height="14rem"
      title="បន្លែចម្រុះ"
      back="#"
      onBack={() => {
        setAsked(asked + 1);
        return false;
      }}
    >
      <p>Asked: {asked}</p>
    </ScreenLayout>
  );
}

/** Small screens inside the page, so all parts are visible together. */
export function ScreenLayoutGallery() {
  return (
    <>
      <Example name="back, one button in the header, and bottom buttons">
        <div>
          <ScreenLayout
            height="26rem"
            title="បន្លែចម្រុះ"
            subtitle="កំពង់ធំ"
            back="#"
            end={<button type="button" aria-label="Menu" className={headerButton}><MenuIcon /></button>}
            bottom={<Button>បន្ត</Button>}
          >
            <div className="flex flex-col gap-3">{cards}</div>
          </ScreenLayout>
        </div>
      </Example>
      <Example name="the back button and a swipe ask first, and stay"><div><AsksFirst /></div></Example>
      <Example name="tabs, a floating button, and a long title">
        <div>
          <ScreenLayout
            height="26rem"
            title={LONG_KHMER}
            tabs={<TabBar label="Main" tabs={tabs} current="sales" />}
            floating={
              <button type="button" aria-label="Add" className="absolute right-4 bottom-4 flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-lg">
                <PlusIcon />
              </button>
            }
          >
            <div className="flex flex-col gap-3">{cards}</div>
          </ScreenLayout>
        </div>
      </Example>
    </>
  );
}
