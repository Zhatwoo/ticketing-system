"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "@/components/toast";
import { Dialog, Field, FormError, Icon, StatusBadge, SubmitButton } from "@/components/ui";
import { api, type TicketDetail } from "@/lib/api";
import { useAction, useDebounced, useQuery } from "@/lib/hooks";
import { parseTicketNumber } from "../filters";

type Props = { slug: string; ticket: TicketDetail };
const notANumber = "Enter a ticket number, for example 1002.";

export function LinkedTickets({ slug, ticket }: Props) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const link = useAction(async (other: number) => {
    await api.tickets.link(slug, ticket.number, other);
    setText("");
    toast("Ticket linked");
  });
  const unlink = useAction(async (other: number) => {
    await api.tickets.unlink(slug, ticket.number, other);
    toast("Link removed");
  });
  return (
    <div className="grid gap-4">
      {ticket.linked.length > 0 && (
        <ul className="grid gap-1">
          {ticket.linked.map((l) => (
            <li key={l.number} className="flex items-start gap-1">
              <div className="min-w-0 flex-1 py-2">
                <Link href={`/app/${slug}/tickets/${l.number}`} className="break-words text-link">
                  #{l.number} {l.subject}
                </Link>
                <div className="mt-1.5">
                  <StatusBadge status={l.status} />
                </div>
              </div>
              <button type="button" aria-label={`Remove link to ticket ${l.number}`} className="icon-btn" onClick={() => unlink.run(l.number)}>
                <Icon name="close" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <FormError error={unlink.error} />
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const other = parseTicketNumber(text);
          if (other) link.run(other);
          else setProblem(notANumber);
        }}
      >
        <Field label="Link a ticket by number" error={problem}>
          {(p) => (
            <div className="flex gap-2">
              <input
                {...p}
                className="input"
                inputMode="numeric"
                autoComplete="off"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setProblem("");
                }}
              />
              <SubmitButton pending={link.pending} className="btn btn-quiet px-4">
                Link ticket
              </SubmitButton>
            </div>
          )}
        </Field>
        <FormError error={link.error} />
      </form>
    </div>
  );
}

export function MergeTicket({ slug, ticket }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4 border-t border-line pt-4">
      <button type="button" className="btn btn-quiet w-full" onClick={() => setOpen(true)}>
        Merge ticket
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Merge ticket #${ticket.number} into another`}>
        <MergeForm slug={slug} ticket={ticket} onDone={() => setOpen(false)} />
      </Dialog>
    </div>
  );
}

function MergeForm({ slug, ticket, onDone }: Props & { onDone: () => void }) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const listId = useId();
  const number = parseTicketNumber(text);
  const settled = useDebounced(number);
  const others = useQuery(`requester-tickets:${slug}:${ticket.requester.id}`, () => api.tickets.list(slug, { requesterId: ticket.requester.id }));
  const target = useQuery(settled ? `ticket:${slug}:${settled}` : null, () => api.tickets.get(slug, settled!));
  const found = number === settled ? target.data : undefined;
  const merge = useAction(async (into: number) => {
    await api.tickets.merge(slug, ticket.number, into);
    toast(`Merged into ticket #${into}`);
    onDone();
  });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!number) return setProblem(notANumber);
        if (number === ticket.number) return setProblem("Choose a different ticket.");
        // Nobody merges into a ticket they have not seen the subject of.
        if (found) merge.run(found.number);
      }}
    >
      <p className="text-muted">Every message moves to the ticket you choose, and this ticket closes. Only tickets from {ticket.requester.name} can be combined. This cannot be undone.</p>
      <Field label="Number of the ticket to keep" error={problem || (number === settled ? target.error?.message : null)}>
        {(p) => (
          <>
            <input
              {...p}
              className="input"
              list={listId}
              inputMode="numeric"
              autoComplete="off"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setProblem("");
                merge.clearError();
              }}
            />
            <datalist id={listId}>
              {others.data?.items.filter((t) => t.number !== ticket.number).map((t) => (
                <option key={t.number} value={t.number}>
                  {t.subject}
                </option>
              ))}
            </datalist>
          </>
        )}
      </Field>
      <div role="status">
        {found && (
          <div className="grid gap-2 rounded-lg bg-mist p-4">
            <p className="font-semibold break-words">
              #{found.number} {found.subject}
            </p>
            <p className="flex flex-wrap items-center gap-2">
              From {found.requester.name} <StatusBadge status={found.status} />
            </p>
          </div>
        )}
      </div>
      <FormError error={merge.error} />
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={onDone}>
          Cancel
        </button>
        <SubmitButton pending={merge.pending} disabled={!!number && !found} className="btn btn-danger disabled:opacity-60">
          Merge tickets
        </SubmitButton>
      </div>
    </form>
  );
}
