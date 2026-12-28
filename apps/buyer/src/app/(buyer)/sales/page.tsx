import { RequireAccess } from "@/access";
import { NoAccessScreen } from "@/components/NoAccessScreen";
import { SalesScreen } from "@/features/sales/SalesScreen";

export default function Page() {
  return (
    <RequireAccess action="sales.view" fallback={<NoAccessScreen />}>
      <SalesScreen />
    </RequireAccess>
  );
}
