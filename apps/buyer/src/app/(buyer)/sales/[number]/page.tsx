import { RequireAccess } from "@/access";
import { NoAccessScreen } from "@/components/NoAccessScreen";
import { SaleScreen } from "@/features/sale/SaleScreen";

export default function Page() {
  return (
    <RequireAccess action="sales.view" fallback={<NoAccessScreen />}>
      <SaleScreen />
    </RequireAccess>
  );
}
