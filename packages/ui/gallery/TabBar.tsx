import { BasketIcon, BoxIcon, ListIcon, TabBar, UserIcon } from "../src";
import { Example } from "./Example";

const tabs = [
  { id: "sales", href: "#", label: "ការលក់", Icon: BasketIcon },
  { id: "items", href: "#", label: "ទំនិញ", Icon: ListIcon },
  { id: "delivery", href: "#", label: "ការដឹកជញ្ជូន", Icon: BoxIcon },
  { id: "account", href: "#", label: "គណនី", Icon: UserIcon },
];

export function TabBarGallery() {
  return (
    <>
      <Example name="two"><TabBar label="Two" tabs={tabs.slice(0, 2)} current="sales" /></Example>
      <Example name="four"><TabBar label="Four" tabs={tabs} current="delivery" /></Example>
    </>
  );
}
