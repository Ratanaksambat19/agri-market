import { RequireAccess } from "@/access";
import { SalesScreen } from "@/features/sales/SalesScreen";
import { NoAccessScreen } from "@/shell/NoAccessScreen";

export default function Page() {
  return (
    <RequireAccess action="sales.view" fallback={<NoAccessScreen />}>
      <SalesScreen />
    </RequireAccess>
  );
}
