import { RequireAccess } from "@/access";
import { ItemsScreen } from "@/features/items/ItemsScreen";
import { NoAccessScreen } from "@/shell/NoAccessScreen";

export default function Page() {
  return (
    <RequireAccess action="items.view" fallback={<NoAccessScreen />}>
      <ItemsScreen />
    </RequireAccess>
  );
}
