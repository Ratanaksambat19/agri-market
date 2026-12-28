import { AlertIcon, Button, Message } from "../src";
import { Example } from "./Example";
import { LONG_KHMER } from "./samples";

export function MessageGallery() {
  return (
    <>
      <Example name="icon, title, text and a next step">
        <Message icon={<AlertIcon className="size-12" />} title="មិនទាន់មានការលក់ទេ" text="បង្កើតការលក់ដំបូងរបស់អ្នក។">
          <Button>បង្កើតការលក់</Button>
        </Message>
      </Example>
      <Example name="long text"><Message title={LONG_KHMER} text={LONG_KHMER} /></Example>
    </>
  );
}
