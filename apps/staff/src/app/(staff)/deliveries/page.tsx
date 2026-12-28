import { DeliveriesScreen } from "@/features/deliveries/DeliveriesScreen";
import { RequireAnyPoint } from "@/shell/NoAccessScreen";

export default function Page() {
  return (
    <RequireAnyPoint action="delivery.view">
      <DeliveriesScreen />
    </RequireAnyPoint>
  );
}
