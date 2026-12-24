import { useEffect, useRef } from "react";

/** Telegram opens chats at the newest message. Scrolls again when one arrives. */
export function ScrollToEnd({ count }: { count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  // The braces matter: scrollIntoView returns a promise in new browsers.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "end" });
  }, [count]);
  return <div ref={ref} />;
}
