import { notFound } from "next/navigation";
import { DEMO } from "@/features/demo/config";

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  if (!DEMO) notFound();
  return children;
}
