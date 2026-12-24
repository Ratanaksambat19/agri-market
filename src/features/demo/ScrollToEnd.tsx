import { useEffect, useRef } from "react";

/** Telegram opens chats at the newest message. Scrolls again when one arrives. */
export function ScrollToEnd({ count }: { count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.scrollIntoView({ block: "end" }), [count]);
  return <div ref={ref} />;
}
