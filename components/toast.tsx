"use client";

import { useSyncExternalStore } from "react";

let message: { id: number; text: string } | null = null;
let timer: ReturnType<typeof setTimeout>;
const listeners = new Set<() => void>();
const set = (next: typeof message) => {
  message = next;
  listeners.forEach((l) => l());
};

/** Short confirmation of something that already worked. Errors belong next to what failed. */
export function toast(text: string) {
  clearTimeout(timer);
  set({ id: (message?.id ?? 0) + 1, text });
  timer = setTimeout(() => set(null), 4000);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function Toaster() {
  const current = useSyncExternalStore(subscribe, () => message, () => null);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center">
      {current && (
        <p key={current.id} className="toast rounded-lg bg-night px-4 py-3 font-medium text-white shadow-lg">
          {current.text}
        </p>
      )}
    </div>
  );
}
