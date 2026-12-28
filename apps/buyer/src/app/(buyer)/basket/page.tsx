import { RequireAccess } from "@/access";
import { NoAccessScreen } from "@/components/NoAccessScreen";
import { BasketScreen } from "@/features/basket/BasketScreen";

export default function Page() {
  return (
    <RequireAccess action="sales.view" fallback={<NoAccessScreen />}>
      <BasketScreen />
    </RequireAccess>
  );
}
