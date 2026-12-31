"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "@/components/toast";
import { NextDeadline } from "@/components/ticket";
import { Check, ConfirmDialog, Dialog, EmptyState, ErrorState, Field, FormError, Icon, PageHeader, PriorityLabel, Skeleton, StatusBadge, SubmitButton, Time } from "@/components/ui";
import { api, refreshQueries, type Ticket, type TicketChanges, type TicketFilters } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { priorities, statuses, statusLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { setQuery, writeSession } from "./browser";
import { SearchBox } from "./fields";
import { parseFilters, toQuery } from "./filters";
import { useDesk, type Desk } from "./use-desk";

// shortcut: loads every shown page again after each change, so rows never repeat or go missing; keep pages apart when people load dozens of them.
async function loadPages(slug: string, query: string, filters: TicketFilters, pages: number) {
  const items: Ticket[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < pages; i++) {
    try {
      const page = await api.tickets.list(slug, { ...filters, cursor });
      items.push(...page.items);
      if (!page.nextCursor) return { query, items, more: false, failed: false };
      cursor = page.nextCursor;
    } catch (e) {
      if (i === 0) throw e;
      return { query, items, more: true, failed: true };
    }
  }
  return { query, items, more: true, failed: false };
}

type ListState = { query: string; pages: number; selected: number[]; result: string };

export function TicketList() {
  const { slug, org } = useWorkspace();
  const filters = parseFilters(useSearchParams());
  const query = toQuery(filters);
  const desk = useDesk();
  // Pages, selection and result belong to one set of filters; other filters start over.
  const [saved, setSaved] = useState<ListState | null>(null);
  const state = saved?.query === query ? saved : { query, pages: 1, selected: [], result: "" };
  const set = (change: Partial<ListState>) => setSaved({ ...state, ...change });

  const list = useQuery(`tickets:${slug}:${query}:${state.pages}`, () => loadPages(slug, query, filters, state.pages));
  const shown = list.data ?? (list.loading ? list.previous : undefined);
  const stale = shown?.query !== query;
  const selected = stale ? [] : shown.items.filter((t) => state.selected.includes(t.number)).map((t) => t.number);
  const hasSla = org.features.includes("sla");

  // The "Back to tickets" link on a ticket returns to these filters.
  useEffect(() => writeSession(`tickets:${slug}`, query), [slug, query]);

  return (
    <>
      <PageHeader
        title="Tickets"
        actions={
          <Link href={`/app/${slug}/tickets/new`} className="btn btn-primary">
            New ticket
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-4">
        <Views filters={filters} query={query} hasSla={hasSla} />
        <Filters filters={filters} query={query} desk={desk.data} hasSla={hasSla} />
        {desk.error && !desk.data && <FormError error={`Some filters could not load. ${desk.error.message}`} />}
        {!shown ? (
          list.error ? <ErrorState error={list.error} /> : <Skeleton rows={6} />
        ) : shown.items.length === 0 ? (
          <NoTickets slug={slug} filters={filters} query={query} />
        ) : (
          <>
            <TicketTable
              slug={slug}
              tickets={shown.items}
              selected={selected}
              onSelect={(numbers) => set({ selected: numbers, result: "" })}
              stale={stale}
              hasSla={hasSla}
            />
            {shown.failed && <FormError error="The next tickets could not load. Check your connection and try again." />}
            {shown.more && !stale && (
              <SubmitButton
                type="button"
                pending={list.loading}
                className="btn btn-quiet justify-self-center"
                onClick={() => {
                  if (shown.failed) refreshQueries();
                  else if (!list.loading) set({ pages: state.pages + 1 });
                }}
              >
                {shown.failed ? "Try again" : "Load more"}
              </SubmitButton>
            )}
          </>
        )}
        {selected.length > 0 ? (
          <BulkBar
            key={query}
            slug={slug}
            numbers={selected}
            staff={desk.data?.staff ?? []}
            onClear={() => set({ selected: [] })}
            onDone={(result) => set({ selected: [], result })}
          />
        ) : (
          <div role="status" className="sticky bottom-3 z-10">
            {state.result && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface py-1.5 pr-1.5 pl-4 shadow-lg">
                <p className="py-1.5 font-medium">{state.result}</p>
                <button type="button" aria-label="Close message" className="icon-btn" onClick={() => set({ result: "" })}>
                  <Icon name="close" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

const pill = (active: boolean) =>
  `inline-flex min-h-11 items-center rounded-lg px-4 font-medium whitespace-nowrap ${active ? "bg-teal text-white" : "bg-teal-soft text-teal-deep hover:bg-line"}`;

function Views({ filters, query, hasSla }: { filters: TicketFilters; query: string; hasSla: boolean }) {
  const { slug } = useWorkspace();
  const saved = useQuery(`views:${slug}`, () => api.views.list(slug));
  const [open, setOpen] = useState<"save" | "delete" | null>(null);
  const builtIn: { name: string; filters: TicketFilters }[] = [
    { name: "Unresolved", filters: { status: "unresolved" } },
    { name: "Mine", filters: { status: "unresolved", assignee: "me" } },
    { name: "Unassigned", filters: { status: "unresolved", assignee: "none" } },
    ...(hasSla ? [{ name: "Overdue", filters: { status: "unresolved", overdue: "1" } as const }] : []),
    { name: "All", filters: {} },
  ];
  const custom = (saved.data ?? []).map((v) => ({ ...v, query: toQuery(v.filters) }));
  const all = [...builtIn.map((v) => ({ id: v.name, name: v.name, query: toQuery(v.filters) })), ...custom];
  const current = all.find((v) => v.query === query);
  const currentSaved = custom.find((v) => v.id === current?.id);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <nav aria-label="Views" className="-mx-4 min-w-0 max-w-[calc(100%+2rem)] overflow-x-auto px-4 py-1.5 sm:mx-0 sm:max-w-full sm:overflow-visible sm:p-0">
        <ul className="flex gap-2 sm:flex-wrap">
          {all.map((v) => (
            <li key={v.id} className="max-w-64">
              <Link href={`/app/${slug}/tickets${v.query && `?${v.query}`}`} aria-current={v === current ? "page" : undefined} className={`${pill(v === current)} max-w-full`} title={v.name}>
                <span className="truncate">{v.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {!current && (
        <button type="button" className="btn btn-quiet px-4" onClick={() => setOpen("save")}>
          Save as view
        </button>
      )}
      {currentSaved && (
        <button type="button" className="btn px-3 text-danger hover:bg-danger-soft" onClick={() => setOpen("delete")}>
          Delete view
        </button>
      )}
      <Dialog open={open === "save"} onClose={() => setOpen(null)} title="Save these filters as a view">
        <SaveView slug={slug} filters={filters} taken={all.map((v) => v.name.toLowerCase())} onDone={() => setOpen(null)} />
      </Dialog>
      {/* Stays mounted without a view while it closes. */}
      <ConfirmDialog
        open={open === "delete" && !!currentSaved}
        onClose={() => setOpen(null)}
        title={`Delete the view ${currentSaved?.name ?? ""}?`}
        confirm="Delete view"
        danger
        action={async () => {
          if (!currentSaved) return;
          await api.views.remove(slug, currentSaved.id);
          toast("View deleted");
        }}
      >
        Only the view goes away. Its tickets stay as they are.
      </ConfirmDialog>
    </div>
  );
}

function SaveView({ slug, filters, taken, onDone }: { slug: string; filters: TicketFilters; taken: string[]; onDone: () => void }) {
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const save = useAction(async () => {
    await api.views.create(slug, { name: name.trim(), filters });
    toast("View saved");
    onDone();
  });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setProblem("Enter a name for the view.");
        if (taken.includes(name.trim().toLowerCase())) return setProblem("Another view already has this name.");
        save.run();
      }}
    >
      <Field label="View name" error={problem}>
        {(p) => (
          <input
            {...p}
            className="input"
            required
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setProblem("");
            }}
          />
        )}
      </Field>
      <FormError error={save.error} />
      <SubmitButton pending={save.pending} className="btn btn-primary justify-self-end">
        Save view
      </SubmitButton>
    </form>
  );
}

/** Reads the address when called, so a late search never brings back filters that changed meanwhile. */
function applyFilters(change: TicketFilters, how: "push" | "replace" = "push") {
  setQuery(toQuery({ ...parseFilters(new URLSearchParams(window.location.search)), ...change }), how);
}

function Filters({ filters, query, desk, hasSla }: { filters: TicketFilters; query: string; desk: Desk | undefined; hasSla: boolean }) {
  const { me } = useWorkspace();
  const [open, setOpen] = useState(false);
  const { q, status, ...rest } = filters;
  const extra = Object.values(rest).filter(Boolean).length + (status === "unresolved" ? 0 : 1);

  return (
    <section aria-label="Filters" className="grid gap-3 rounded-xl border border-line bg-surface p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox label="Search number, subject or requester" value={q ?? ""} onSearch={(text) => applyFilters({ q: text || undefined }, "replace")} />
        <button type="button" aria-expanded={open} aria-controls="ticket-filters" className="btn btn-quiet px-4 md:hidden" onClick={() => setOpen(!open)}>
          {extra ? `Filters (${extra})` : "Filters"}
        </button>
      </div>
      <div id="ticket-filters" className={`gap-2 sm:grid-cols-2 md:grid md:grid-cols-3 2xl:grid-cols-6 ${open ? "grid" : "hidden"}`}>
        <select aria-label="Status" className="input" value={status ?? "all"} onChange={(e) => applyFilters({ status: e.target.value === "all" ? undefined : (e.target.value as TicketFilters["status"]) })}>
          <option value="unresolved">Unresolved</option>
          <option value="all">Any status</option>
          {statuses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <select aria-label="Priority" className="input" value={filters.priority ?? ""} onChange={(e) => applyFilters({ priority: priorities.find((p) => p.id === e.target.value)?.id })}>
          <option value="">Any priority</option>
          {priorities.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <select aria-label="Assignee" className="input" value={filters.assignee ?? ""} onChange={(e) => applyFilters({ assignee: e.target.value || undefined })}>
          <option value="">Any assignee</option>
          <option value="me">Assigned to me</option>
          <option value="none">Unassigned</option>
          {desk?.staff.filter((m) => m.id !== me.id).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <select aria-label="Team" className="input" value={filters.teamId ?? ""} onChange={(e) => applyFilters({ teamId: e.target.value || undefined })}>
          <option value="">Any team</option>
          {desk?.teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select aria-label="Category" className="input" value={filters.categoryId ?? ""} onChange={(e) => applyFilters({ categoryId: e.target.value || undefined })}>
          <option value="">Any category</option>
          {desk?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Tag" className="input" value={filters.tag ?? ""} onChange={(e) => applyFilters({ tag: e.target.value || undefined })}>
          <option value="">Any tag</option>
          {/* Tags typed on a ticket may not be in the company's list. */}
          {filters.tag && !desk?.tags.some((t) => t.name === filters.tag) && <option>{filters.tag}</option>}
          {desk?.tags.map((t) => (
            <option key={t.id}>{t.name}</option>
          ))}
        </select>
      </div>
      {(hasSla || filters.requesterId || query) && (
        <div className={`flex-wrap items-center gap-x-5 gap-y-1 md:flex ${open || query ? "flex" : "hidden"}`}>
          {hasSla && <Check label="Overdue only" checked={filters.overdue === "1"} onChange={(e) => applyFilters({ overdue: e.target.checked ? "1" : undefined })} />}
          {filters.requesterId && <Check label="One requester only" checked onChange={() => applyFilters({ requesterId: undefined })} />}
          {query && (
            <button type="button" className="inline-flex min-h-11 items-center text-link" onClick={() => setQuery("")}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function NoTickets({ slug, filters, query }: { slug: string; filters: TicketFilters; query: string }) {
  if (!query)
    return (
      <EmptyState
        title="Nothing left to resolve"
        action={
          <button type="button" className="btn btn-quiet" onClick={() => applyFilters({ status: undefined })}>
            Show all tickets
          </button>
        }
      >
        New tickets from the portal and email appear here.
      </EmptyState>
    );
  if (query === toQuery({}))
    return (
      <EmptyState
        title="No tickets yet"
        action={
          <Link href={`/app/${slug}/tickets/new`} className="btn btn-primary">
            New ticket
          </Link>
        }
      >
        They arrive from the portal and email, or you can create one for a requester.
      </EmptyState>
    );
  return (
    <EmptyState
      title="No tickets match these filters"
      action={
        filters.status ? (
          <button type="button" className="btn btn-quiet" onClick={() => applyFilters({ status: undefined })}>
            Search every status
          </button>
        ) : (
          <button type="button" className="btn btn-quiet" onClick={() => setQuery("")}>
            Clear filters
          </button>
        )
      }
    >
      {filters.status === "unresolved" ? "Only unresolved tickets were searched." : "Try fewer filters or a different search."}
    </EmptyState>
  );
}

function TicketTable({ slug, tickets, selected, onSelect, stale, hasSla }: { slug: string; tickets: Ticket[]; selected: number[]; onSelect: (numbers: number[]) => void; stale: boolean; hasSla: boolean }) {
  const all = selected.length === tickets.length;
  const wide = "hidden @4xl:table-cell";
  return (
    <div className="@container">
      <div aria-busy={stale} className={`overflow-x-auto rounded-xl border border-line bg-surface transition-opacity duration-150 ${stale ? "opacity-60" : ""}`}>
        <table className="table">
          <caption className="sr-only">Tickets, last updated first</caption>
          <thead>
            <tr>
              <th scope="col" className="w-11 p-0! pl-1!">
                <label className="flex size-11 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label="Select all shown tickets"
                    className="size-5"
                    disabled={stale}
                    checked={all}
                    ref={(el) => {
                      if (el) el.indeterminate = !all && selected.length > 0;
                    }}
                    onChange={() => onSelect(all ? [] : tickets.map((t) => t.number))}
                  />
                </label>
              </th>
              <th scope="col" className="pl-2!">Ticket</th>
              <th scope="col" className={wide}>Requester</th>
              <th scope="col" className={wide}>Status</th>
              <th scope="col" className={wide}>Priority</th>
              <th scope="col" className={wide}>Assignee</th>
              {hasSla && <th scope="col" className={wide}>Next deadline</th>}
              <th scope="col" className={wide}>Updated</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => {
              const checked = selected.includes(t.number);
              return (
                <tr key={t.number} className={checked ? "bg-teal-soft" : "hover:bg-mist"}>
                  <td className="p-0! pt-1.5! pl-1! align-top! @4xl:pt-0! @4xl:align-middle!">
                    <label className="flex size-11 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        aria-label={`Select ticket ${t.number}`}
                        className="size-5"
                        disabled={stale}
                        checked={checked}
                        onChange={() => onSelect(checked ? selected.filter((n) => n !== t.number) : [...selected, t.number])}
                      />
                    </label>
                  </td>
                  <td className="w-full py-1.5! pl-2! @4xl:min-w-56">
                    <Link href={`/app/${slug}/tickets/${t.number}`} className="flex min-h-11 items-center gap-2 font-semibold hover:text-teal hover:underline">
                      <span className="self-start pt-2.5 font-normal text-muted tabular-nums">#{t.number}</span>
                      <span className="line-clamp-2 min-w-0 py-1 break-words">{t.subject}</span>
                    </Link>
                    <div className="grid gap-2 pb-2 @4xl:hidden">
                      <p className="break-words text-muted">
                        {t.requester.name}, updated <Time at={t.updatedAt} />
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        <StatusBadge status={t.status} />
                        <PriorityLabel priority={t.priority} />
                        <span>{t.assignee ? `Assigned to ${t.assignee.name}` : "Unassigned"}</span>
                        {hasSla && <NextDeadline ticket={t} />}
                      </div>
                    </div>
                  </td>
                  <td className={`${wide} break-words`}>{t.requester.name}</td>
                  <td className={wide}>
                    <StatusBadge status={t.status} />
                  </td>
                  <td className={wide}>
                    <PriorityLabel priority={t.priority} />
                  </td>
                  <td className={`${wide} break-words`}>{t.assignee?.name ?? <span className="text-muted">Unassigned</span>}</td>
                  {hasSla && (
                    <td className={`${wide} text-sm`}>
                      <NextDeadline ticket={t} />
                    </td>
                  )}
                  <td className={`${wide} text-sm text-muted`}>
                    <Time at={t.updatedAt} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const count = (n: number) => `${n} ${n === 1 ? "ticket" : "tickets"}`;

function BulkBar({ slug, numbers, staff, onClear, onDone }: { slug: string; numbers: number[]; staff: Desk["staff"]; onClear: () => void; onDone: (result: string) => void }) {
  const { me } = useWorkspace();
  const [changes, setChanges] = useState<TicketChanges>({});
  const [closing, setClosing] = useState(false);
  const update = async () => {
    const { updated, skipped } = await api.tickets.updateMany(slug, numbers, changes);
    const why = changes.status ? `: ${statusLabel[changes.status]} is not a next step from their current status.` : ".";
    onDone(`${count(updated)} updated.${skipped ? ` ${count(skipped)} skipped${why}` : ""}`);
  };
  const save = useAction(update);
  const nothing = !Object.values(changes).some((v) => v !== undefined);
  const set = (change: TicketChanges) => setChanges((c) => ({ ...c, ...change }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (nothing) return;
    if (changes.status === "closed") setClosing(true);
    else save.run();
  }
  return (
    <form onSubmit={onSubmit} aria-label="Change selected tickets" className="sticky bottom-3 z-10 grid gap-3 rounded-xl border border-line bg-surface p-3 shadow-lg">
      <div className="grid grid-cols-2 items-center gap-2 lg:grid-cols-[auto_repeat(3,minmax(0,1fr))_auto_auto]">
        <p role="status" className="px-1 font-semibold whitespace-nowrap">
          {numbers.length} selected
        </p>
        <button type="button" className="btn px-3 text-teal hover:bg-teal-soft lg:order-last" onClick={onClear}>
          Clear selection
        </button>
        <select aria-label="New status" className="input" value={changes.status ?? ""} onChange={(e) => set({ status: statuses.find((s) => s.id === e.target.value)?.id })}>
          <option value="">Keep status</option>
          {/* Nothing can go back to New. */}
          {statuses.filter((s) => s.id !== "new").map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <select aria-label="New priority" className="input" value={changes.priority ?? ""} onChange={(e) => set({ priority: priorities.find((p) => p.id === e.target.value)?.id })}>
          <option value="">Keep priority</option>
          {priorities.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <select
          aria-label="New assignee"
          className="input"
          value={changes.assigneeId === undefined ? "" : (changes.assigneeId ?? "none")}
          onChange={(e) => set({ assigneeId: e.target.value === "" ? undefined : e.target.value === "none" ? null : e.target.value })}
        >
          <option value="">Keep assignee</option>
          <option value={me.id}>Assign to me</option>
          <option value="none">Unassigned</option>
          {staff.filter((m) => m.id !== me.id).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <SubmitButton pending={save.pending} disabled={nothing} className="btn btn-primary px-3 disabled:opacity-60">
          Update {numbers.length === 1 ? "ticket" : "tickets"}
        </SubmitButton>
      </div>
      <FormError error={save.error} />
      <ConfirmDialog open={closing} onClose={() => setClosing(false)} title={`Close ${count(numbers.length)}?`} confirm={numbers.length === 1 ? "Close ticket" : "Close tickets"} danger action={update}>
        A closed ticket cannot be opened again. A new reply needs a follow-up ticket.
      </ConfirmDialog>
    </form>
  );
}
