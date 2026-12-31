import type { ReactNode } from "react";
import { Icon } from "./ui";

/** A question that opens to its answer. Items with the same `name` close each other. */
export function Disclosure({ name, title, aside, children }: { name: string; title: string; aside?: string; children: ReactNode }) {
  return (
    <details name={name} className="disclosure group border-t border-line">
      <summary className="flex list-none items-center justify-between gap-4 py-5 text-lg font-medium transition-colors duration-150 hover:text-teal [&::-webkit-details-marker]:hidden">
        {title}
        <span className="flex shrink-0 items-center gap-3 text-base font-normal text-muted">
          {aside}
          <Icon name="chevron" className="size-5 text-teal transition-transform duration-200 ease-out group-open:rotate-180" />
        </span>
      </summary>
      <div className="max-w-prose pb-6 text-muted">{children}</div>
    </details>
  );
}
