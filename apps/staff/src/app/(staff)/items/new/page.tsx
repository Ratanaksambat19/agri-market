import { RequireAccess } from "@/access";
import { ItemForm } from "@/features/items/ItemForm";
import { NoAccessScreen } from "@/shell/NoAccessScreen";

export default function Page() {
  return (
    <RequireAccess action="items.create" fallback={<NoAccessScreen />}>
      <ItemForm />
    </RequireAccess>
  );
}
