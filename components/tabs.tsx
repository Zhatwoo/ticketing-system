"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

type Props = {
  label: string;
  items: { label: string; panel: ReactNode }[];
  /** "side" puts the list beside the panel on large screens. */
  layout?: "top" | "side";
};

export function Tabs({ label, items, layout = "top" }: Props) {
  const [active, setActive] = useState(0);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const side = layout === "side";

  function onKeyDown(e: KeyboardEvent) {
    const last = items.length - 1;
    let next: number;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = active === last ? 0 : active + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = active === 0 ? last : active - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className={side ? "grid gap-6 lg:grid-cols-[15rem_1fr] lg:gap-10" : "grid gap-6"}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className={`flex flex-wrap gap-2 ${side ? "lg:flex-col lg:gap-1" : ""}`}
      >
        {items.map((item, i) => (
          <button
            key={item.label}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={`min-h-11 rounded-lg px-4 text-left font-medium transition-[color,background-color,scale] duration-150 active:scale-[0.98] ${
              side ? "lg:py-4 lg:text-xl" : ""
            } ${
              i === active
                ? "bg-teal text-white"
                : "bg-teal-soft text-teal-deep hover:bg-line"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {/* Panels share one grid cell so switching never changes the page height. */}
      <div className="grid min-w-0">
        {items.map((item, i) => (
          <div
            key={item.label}
            role="tabpanel"
            id={`${id}-panel-${i}`}
            aria-labelledby={`${id}-tab-${i}`}
            className={`col-start-1 row-start-1 min-w-0 transition-[opacity,visibility] duration-200 ${
              i === active ? "" : "invisible opacity-0"
            }`}
          >
            {item.panel}
          </div>
        ))}
      </div>
    </div>
  );
}
