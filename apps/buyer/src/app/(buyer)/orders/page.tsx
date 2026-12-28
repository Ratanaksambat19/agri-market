import { RequireAccess } from "@/access";
import { NoAccessScreen } from "@/components/NoAccessScreen";
import { OrdersScreen } from "@/features/orders/OrdersScreen";

export default function Page() {
  return (
    <RequireAccess action="order.view" fallback={<NoAccessScreen />}>
      <OrdersScreen />
    </RequireAccess>
  );
}
