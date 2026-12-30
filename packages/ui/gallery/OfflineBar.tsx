import { Button, Card, OfflineBar, ScreenLayout } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

/** Every screen has the bar already, this page too. A screen never adds it. */
export function OfflineBarGallery() {
  return (
    <>
      <Example name="Turn on flight mode to see it below the header"><OfflineBar /></Example>
      <Example name="in a small screen, with buttons">
        <div>
          <ScreenLayout height="20rem" title="ការលក់" bottom={<Button>បន្ត</Button>}>
            <div className="flex flex-col gap-3">
              <Button variant="secondary">ប៊ូតុងដំបូង</Button>
              <Card>{LONG_KHMER}</Card>
            </div>
          </ScreenLayout>
        </div>
      </Example>
    </>
  );
}
