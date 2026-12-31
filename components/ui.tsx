"use client";

import Link from "next/link";
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { ApiError } from "@/lib/api";
import { refreshQueries } from "@/lib/api";
import type { Priority, TicketStatus } from "@/lib/api";
import { formatDateTime, formatRelative, initials } from "@/lib/format";
import { useAction, useNow, type Query } from "@/lib/hooks";
import { priorityLabel, statusLabel } from "@/lib/rules";

// ---------------------------------------------------------------- page parts

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-2xl break-words sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-prose text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** A titled block of a page. Settings pages are a stack of these. */
export function Section({ title, description, actions, children }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={id} className="text-lg tracking-normal">
            {title}
          </h2>
          {description && <p className="mt-1.5 max-w-prose text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------- form parts

type FieldProps = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

/** Label, hint and error around one control: <Field label="Name">{(p) => <input {...p} className="input" />}</Field> */
export function Field({ label, hint, error, children }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: (props: FieldProps) => ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy || undefined, "aria-invalid": error ? true : undefined })}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Checkbox with its label in one 44px target. */
export function Check({ label, hint, ...input }: { label: ReactNode; hint?: ReactNode } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
      <input type="checkbox" {...input} className="mt-0.5 size-5 shrink-0" />
      <span>
        {label}
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function FormError({ error }: { error: ApiError | string | null | undefined }) {
  return (
    <div role="alert">
      {error && (
        <p className="rounded-lg bg-danger-soft px-4 py-3 font-medium text-danger">
          {typeof error === "string" ? error : error.message}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ pending, children, className = "btn btn-primary", ...rest }: { pending: boolean } & ComponentProps<"button">) {
  return (
    <button type="submit" {...rest} aria-disabled={pending || undefined} aria-busy={pending || undefined} className={`${className} aria-disabled:opacity-60`}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- dialogs

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl bg-surface p-5 text-ink shadow-2xl sm:p-6 ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      {open && (
        <>
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={id} className="pt-1.5 text-xl tracking-normal">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mt-1 -mr-2">
              <Icon name="close" />
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

/** Asks before something that is hard to undo. Closes itself when `action` worked. */
export function ConfirmDialog({ open, onClose, title, children, confirm, action, danger }: { open: boolean; onClose: () => void; title: string; children: ReactNode; confirm: string; action: () => Promise<unknown>; danger?: boolean }) {
  const run = useAction(action);
  const close = () => {
    run.clearError();
    onClose();
  };
  return (
    <Dialog open={open} onClose={close} title={title}>
      <div className="grid gap-5">
        <div className="text-muted">{children}</div>
        <FormError error={run.error} />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={close} className="btn btn-quiet">
            Cancel
          </button>
          <SubmitButton
            type="button"
            pending={run.pending}
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={async () => {
              if (await run.run()) close();
            }}
          >
            {confirm}
          </SubmitButton>
        </div>
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------------- loading, empty and failed

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" className="grid gap-3">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-14 rounded-lg" />
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-prose text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ error }: { error: ApiError }) {
  return (
    <div role="alert" className="rounded-xl border border-line bg-surface px-6 py-12 text-center">
      <p className="mx-auto max-w-prose text-lg font-medium">{error.message}</p>
      <div className="mt-5 flex justify-center">
        {error.statusCode === 401 ? (
          <Link href="/login" className="btn btn-primary">
            Log in
          </Link>
        ) : error.statusCode === 403 || error.statusCode === 404 ? null : (
          <button type="button" onClick={refreshQueries} className="btn btn-primary">
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

/** Shows the right state of a query: <Loaded query={tickets}>{(data) => ...}</Loaded> */
export function Loaded<T>({ query, fallback, children }: { query: Query<T>; fallback?: ReactNode; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (query.error) return <ErrorState error={query.error} />;
  return fallback ?? <Skeleton />;
}

// ---------------------------------------------------------------- small displays

const statusColor: Record<TicketStatus, string> = {
  new: "bg-teal-soft text-teal-deep",
  open: "bg-teal text-white",
  pending: "bg-sun text-night",
  on_hold: "bg-sun-soft text-night",
  resolved: "bg-night text-white",
  closed: "bg-line text-ink",
};
export const Badge = ({ children, className = "bg-teal-soft text-teal-deep" }: { children: ReactNode; className?: string }) => (
  <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${className}`}>{children}</span>
);
export const StatusBadge = ({ status }: { status: TicketStatus }) => <Badge className={statusColor[status]}>{statusLabel[status]}</Badge>;

const priorityBars: Record<Priority, number> = { low: 1, normal: 2, high: 3, urgent: 4 };
/** Bars plus the word, so the meaning never depends on color. */
export function PriorityLabel({ priority }: { priority: Priority }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap ${priority === "urgent" ? "font-semibold text-danger" : ""}`}>
      <svg viewBox="0 0 16 12" aria-hidden="true" className="h-3 w-4 fill-current">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={i * 4} y={9 - i * 3} width="3" height={3 + i * 3} opacity={i < priorityBars[priority] ? 1 : 0.2} />
        ))}
      </svg>
      {priorityLabel[priority]}
    </span>
  );
}

export function Time({ at }: { at: number }) {
  const now = useNow();
  return (
    <time dateTime={new Date(at * 1000).toISOString()} title={formatDateTime(at)} className="whitespace-nowrap">
      {/* The shared clock ticks slowly, so something from this moment can seem to be in the future. */}
      {formatRelative(at, at - now < 60 ? Math.max(at, now) : now)}
    </time>
  );
}

export const Avatar = ({ name }: { name: string }) => (
  <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-soft text-sm font-semibold text-teal-deep">
    {initials(name)}
  </span>
);

// ---------------------------------------------------------------- icons

const paths = {
  close: "M5 5l10 10M15 5L5 15",
  menu: "M3 5.5h14M3 10h14M3 14.5h14",
  plus: "M10 4v12M4 10h12",
  search: "M9 15A6 6 0 109 3a6 6 0 000 12zM13.5 13.5L17 17",
  chevron: "M5 7.5l5 5 5-5",
  back: "M12 4.5L6.5 10l5.5 5.5",
  bell: "M5 8a5 5 0 0110 0c0 4 1.5 5.5 1.5 5.5h-13S5 12 5 8zM8.5 16.5h3",
  clip: "M14.5 9l-5 5a3 3 0 01-4.2-4.2l6-6a2 2 0 012.9 2.8l-6 6a1 1 0 01-1.4-1.4l5-5",
  more: "M4.5 10h.01M10 10h.01M15.5 10h.01",
  trash: "M4 5.5h12M8 5.5v-2h4v2M5.5 5.5l.7 11h7.6l.7-11",
  dashboard: "M3 3h6v7H3zM11 3h6v4h-6zM11 9h6v8h-6zM3 12h6v5H3z",
  ticket: "M3 5h14v3.2a1.8 1.8 0 000 3.6V15H3v-3.2a1.8 1.8 0 000-3.6zM12 5v2M12 9v2M12 13v2",
  people: "M7.5 9a3 3 0 100-6 3 3 0 000 6zM2 17c0-3.3 2.5-5.5 5.5-5.5S13 13.700 13 17M13 3.300a3 3 0 010 5.400M15 11.900c1.800.700 3 2.500 3 5.100",
  book: "M10 5c-1.500-1.200-4-1.500-7-1.500v12c3 0 5.500.300 7 1.500 1.500-1.200 4-1.500 7-1.500v-12c-3 0-5.500.300-7 1.500zM10 5v12",
  chart: "M3 17h14M5.500 17v-6M10 17V4M14.500 17V8",
  settings: "M3 6h8M15 6h2M3 14h2M9 14h8M13 8a2 2 0 100-4 2 2 0 000 4zM7 16a2 2 0 100-4 2 2 0 000 4z",
  company: "M4 17V3h8v14M12 8h4v9M2.500 17h15M7 6.500h2M7 10h2M7 13.500h2",
  card: "M2.500 5h15v10.500h-15zM2.500 8.500h15",
  log: "M4 3h12v14H4zM7 7h6M7 10h6M7 13h3",
  user: "M10 9.500a3.200 3.200 0 100-6.500 3.200 3.200 0 000 6.500zM3.500 17c0-3.300 2.900-5.500 6.500-5.500s6.500 2.200 6.500 5.500",
  check: "M4 10.500l4 4 8-9",
  info: "M10 17.5a7.5 7.5 0 100-15 7.5 7.5 0 000 15zM10 9v4.5M10 6.5h.01",
} as const;
export type IconName = keyof typeof paths;
export const Icon = ({ name, className = "size-5" }: { name: IconName; className?: string }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className={`shrink-0 fill-none stroke-current ${className}`} strokeWidth={name === "more" ? 2.5 : 1.6} strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>
);
