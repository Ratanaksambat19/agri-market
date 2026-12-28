import { RequireAccess } from "@/access";
import { ItemsStep } from "@/features/draft/ItemsStep";
import { NoAccessScreen } from "@/shell/NoAccessScreen";

export default function Page() {
  return (
    <RequireAccess action="sales.create" fallback={<NoAccessScreen />}>
      <ItemsStep />
    </RequireAccess>
  );
}
