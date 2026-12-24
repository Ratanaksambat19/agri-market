"use client";

import { useEffect } from "react";
import { create } from "zustand";

const useToastStore = create<{ text: string | null; id: number }>(() => ({ text: null, id: 0 }));

export const showToast = (text: string) =>
  useToastStore.setState((state) => ({ text, id: state.id + 1 }));

export function Toast() {
  const { text, id } = useToastStore();
  useEffect(() => {
    if (id === 0) return;
    const timer = setTimeout(() => useToastStore.setState({ text: null }), 4000);
    return () => clearTimeout(timer);
  }, [id]);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(4.5rem+var(--safe-top))] z-10 mx-auto max-w-[430px] px-4"
    >
      {text && <p className="rounded-button bg-ink px-4 py-3 text-center text-[15px] font-medium text-white shadow-lg">{text}</p>}
    </div>
  );
}
