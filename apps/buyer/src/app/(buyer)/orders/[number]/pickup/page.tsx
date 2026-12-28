import { RequireAccess } from "@/access";
import { NoAccessScreen } from "@/components/NoAccessScreen";
import { PickupScreen } from "@/features/pickup/PickupScreen";

export default function Page() {
  return (
    <RequireAccess action="order.view" fallback={<NoAccessScreen />}>
      <PickupScreen />
    </RequireAccess>
  );
}
