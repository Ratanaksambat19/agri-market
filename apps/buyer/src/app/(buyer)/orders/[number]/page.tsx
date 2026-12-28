import { RequireAccess } from "@/access";
import { NoAccessScreen } from "@/components/NoAccessScreen";
import { OrderScreen } from "@/features/order/OrderScreen";

export default function Page() {
  return (
    <RequireAccess action="order.view" fallback={<NoAccessScreen />}>
      <OrderScreen />
    </RequireAccess>
  );
}
