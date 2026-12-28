import { AppShell } from "@/shell/AppShell";

export default function StaffLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
