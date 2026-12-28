import { RequireAccess } from "@/access";
import { ItemRoute } from "@/shell/ItemRoute";
import { NoAccessScreen } from "@/shell/NoAccessScreen";

export default function Page() {
  return (
    <RequireAccess action="items.edit" fallback={<NoAccessScreen />}>
      <ItemRoute />
    </RequireAccess>
  );
}
