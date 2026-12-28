import { ProgressRoute } from "@/shell/DeliveryRoute";
import { RequireAnyPoint } from "@/shell/NoAccessScreen";

export default function Page() {
  return (
    <RequireAnyPoint action="delivery.view">
      <ProgressRoute />
    </RequireAnyPoint>
  );
}
