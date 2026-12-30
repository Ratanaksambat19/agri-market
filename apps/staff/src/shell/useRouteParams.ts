import { useParams } from "next/navigation";
import { useState } from "react";

/**
 * The parts of the address that this page was opened with. Next.js keeps a page after someone leaves it, and useParams then
 * gives the kept page the address of the new one. Without its own number it would load again, and lose its scroll position
 * and what was typed.
 */
export function useRouteParams<T extends Record<string, string>>(): T {
  const now = useParams<T>();
  const [first] = useState(now);
  return first;
}
