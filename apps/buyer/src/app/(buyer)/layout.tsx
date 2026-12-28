import { RequireBuyer } from "@/features/sales/RequireBuyer";

export default function BuyerLayout({ children }: LayoutProps<"/">) {
  return <RequireBuyer>{children}</RequireBuyer>;
}
