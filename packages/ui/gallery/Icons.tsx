import * as icons from "../src/icons";
import { Example } from "./Example";

export function IconsGallery() {
  return (
    <Example name="Every icon">
      <ul className="grid grid-cols-3 gap-3 text-center text-[13px]">
        {Object.entries(icons).map(([name, Icon]) => (
          <li key={name} className="flex flex-col items-center gap-1"><Icon />{name}</li>
        ))}
      </ul>
    </Example>
  );
}
