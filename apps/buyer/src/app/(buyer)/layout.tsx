import { RequireBuyer } from "@/features/session/RequireBuyer";

export default function BuyerLayout({ children }: LayoutProps<"/">) {
  return <RequireBuyer>{children}</RequireBuyer>;
}
