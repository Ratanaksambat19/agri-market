import { Card, Row } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

export function CardGallery() {
  return (
    <>
      <Example name="Card"><Card>ទំនិញសហគមន៍</Card></Example>
      <Example name="Row">
        <Card className="flex flex-col gap-2 p-3.5">
          <Row label="សរុប" value="15,500 ៛" />
          <Row label={LONG_KHMER} value="1,234,500 ៛" />
        </Card>
      </Example>
    </>
  );
}
