"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { SlaTimer, Thread } from "@/components/ticket";
import { toast } from "@/components/toast";
import { ConfirmDialog, EmptyState, FormError, Icon, Loaded, PageHeader, Section, StatusBadge, Time } from "@/components/ui";
import { api, type TicketDetail, type TicketStatus } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { canMoveTo, statuses, statusLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { readSession } from "../browser";
import { parseTicketNumber } from "../filters";
import { useDesk, type Desk } from "../use-desk";
import { Composer } from "./composer";
import { LinkedTickets, MergeTicket } from "./linked-tickets";
import { FilingForm, OwnerForm } from "./properties";

export function TicketPage() {
  const { slug } = useWorkspace();
  const { number: segment } = useParams<{ number: string }>();
  const number = parseTicketNumber(segment);
  const ticket = useQuery(number ? `ticket:${slug}:${number}` : null, () => api.tickets.get(slug, number!));
  const desk = useDesk();
  const [back] = useState(() => readSession(`tickets:${slug}`));
  const listHref = `/app/${slug}/tickets${back ? `?${back}` : ""}`;

  if (number === null || (ticket.error?.statusCode === 404 && !ticket.data))
    return (
      <>
        <PageHeader title="Ticket not found" />
        <EmptyState
          title={`There is no ticket ${segment} here`}
          action={
            <Link href={listHref} className="btn btn-primary">
              Back to tickets
            </Link>
          }
        >
          Check the number, or search for the subject or requester in the ticket list.
        </EmptyState>
      </>
    );
  return (
    <>
      <Link href={listHref} className="mb-2 -ml-1.5 inline-flex min-h-11 items-center gap-1 font-medium text-teal hover:underline">
        <Icon name="back" />
        Back to tickets
      </Link>
      <Loaded query={ticket}>
        {(t) => <Loaded query={desk}>{(d) => <Detail key={t.number} ticket={t} desk={d} />}</Loaded>}
      </Loaded>
    </>
  );
}

const channelText = { portal: "from the portal", email: "by email", agent: "by an agent" };

function Detail({ ticket, desk }: { ticket: TicketDetail; desk: Desk }) {
  const { slug, me, org } = useWorkspace();
  const { requester, rating, mergedInto, viewers } = ticket;
  return (
    <>
      <PageHeader
        title={ticket.subject}
        description={
          <>
            #{ticket.number} from {requester.name} (<span className="break-all">{requester.email}</span>), created <Time at={ticket.createdAt} /> {channelText[ticket.channel]}.{" "}
            <Link href={`/app/${slug}/tickets?status=all&requesterId=${encodeURIComponent(requester.id)}`} className="text-link">
              See all their tickets
            </Link>
          </>
        }
        actions={
          mergedInto === null && (
            <button type="button" className="btn btn-primary" onClick={() => document.querySelector<HTMLTextAreaElement>("#composer textarea")?.focus()}>
              {ticket.status === "closed" ? "Write note" : "Write reply"}
            </button>
          )
        }
      />
      <div className="mb-6 grid gap-3 empty:hidden">
        {mergedInto !== null && (
          <p className="rounded-xl bg-sun-soft px-4 py-3 font-medium">
            This ticket was merged. The conversation continues in{" "}
            <Link href={`/app/${slug}/tickets/${mergedInto}`} className="text-link">
              ticket #{mergedInto}
            </Link>
            .
          </p>
        )}
        {viewers.length > 0 && (
          <p role="status" className="rounded-xl bg-sun px-4 py-3 font-medium text-night">
            {new Intl.ListFormat("en").format(viewers)} {viewers.length === 1 ? "has" : "have"} this ticket open. Check before you reply, so the requester does not get two answers.
          </p>
        )}
      </div>
      <div className="@container">
        <div className="grid items-start gap-6 @3xl:grid-cols-[minmax(0,1fr)_18rem] @3xl:grid-rows-[auto_1fr] @5xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0 @3xl:col-start-2">
            <Section title="Properties">
              <div className="grid gap-5">
                <StatusControl slug={slug} ticket={ticket} />
                <OwnerForm slug={slug} ticket={ticket} desk={desk} />
                {org.features.includes("sla") && (
                  <dl className="grid gap-3 border-t border-line pt-4">
                    <div>
                      <dt className="text-sm text-muted">First reply</dt>
                      <dd>
                        <SlaTimer ticket={ticket} kind="response" />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-muted">Resolution</dt>
                      <dd>
                        <SlaTimer ticket={ticket} kind="resolution" />
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            </Section>
          </div>
          <div className="grid min-w-0 gap-6 @3xl:col-start-1 @3xl:row-span-2 @3xl:row-start-1">
            <section aria-labelledby="conversation" className="min-w-0">
              <h2 id="conversation" className="sr-only">
                Conversation
              </h2>
              <Thread messages={ticket.messages} meId={me.id} />
            </section>
            {rating && (
              <Section title={`Rated ${rating.score} out of 5`}>
                <p className="max-w-prose break-words whitespace-pre-wrap">{rating.comment || `${requester.name} left no comment.`}</p>
              </Section>
            )}
            {mergedInto === null && <Composer ticket={ticket} staff={desk.staff} />}
          </div>
          <div className="grid min-w-0 gap-6 @3xl:col-start-2">
            <Section title="Details">
              <FilingForm slug={slug} ticket={ticket} desk={desk} />
            </Section>
            <Section title="Linked tickets">
              <LinkedTickets slug={slug} ticket={ticket} />
              {mergedInto === null && <MergeTicket slug={slug} ticket={ticket} />}
            </Section>
            <details className="group rounded-xl border border-line bg-surface">
              <summary className="flex min-h-14 list-none items-center justify-between gap-3 px-4 text-lg font-semibold sm:px-6 [&::-webkit-details-marker]:hidden">
                History
                <Icon name="chevron" className="size-5 transition-transform duration-150 group-open:rotate-180" />
              </summary>
              <ol className="grid gap-3 px-4 pb-5 sm:px-6">
                {ticket.events.toReversed().map((e) => (
                  <li key={e.id} className="break-words">
                    <span className="font-medium">{e.actor}</span> {e.text}
                    <span className="block text-sm text-muted">
                      <Time at={e.createdAt} />
                    </span>
                  </li>
                ))}
                {ticket.events.length === 0 && <li className="text-muted">Nothing has changed yet.</li>}
              </ol>
            </details>
          </div>
        </div>
      </div>
    </>
  );
}

const moveLabel: Record<TicketStatus, string> = {
  new: "Set to new",
  open: "Set to open",
  pending: "Set to pending",
  on_hold: "Put on hold",
  resolved: "Resolve",
  closed: "Close ticket",
};

function StatusControl({ slug, ticket }: { slug: string; ticket: TicketDetail }) {
  const [closing, setClosing] = useState(false);
  const update = async (status: TicketStatus) => {
    await api.tickets.update(slug, ticket.number, { status });
    toast(`Status changed to ${statusLabel[status]}`);
  };
  const move = useAction(update);
  return (
    <div className="grid gap-3">
      <p className="flex items-center gap-2">
        <span className="font-medium">Status</span>
        <StatusBadge status={ticket.status} />
      </p>
      {ticket.status === "closed" ? (
        <p className="text-sm text-muted">Closed is final.</p>
      ) : (
        <div role="group" aria-label="Change status" className="flex flex-wrap gap-2">
          {statuses
            .filter((s) => s.id !== ticket.status && canMoveTo(ticket.status, s.id))
            .map((s) => (
              <button key={s.id} type="button" aria-disabled={move.pending || undefined} className="btn btn-quiet px-3 aria-disabled:opacity-60" onClick={() => (s.id === "closed" ? setClosing(true) : move.run(s.id))}>
                {ticket.status === "resolved" && s.id === "open" ? "Reopen ticket" : moveLabel[s.id]}
              </button>
            ))}
        </div>
      )}
      <FormError error={move.error} />
      <ConfirmDialog open={closing} onClose={() => setClosing(false)} title="Close this ticket?" confirm="Close ticket" danger action={() => update("closed")}>
        A closed ticket cannot be opened again. A new reply needs a follow-up ticket.
      </ConfirmDialog>
    </div>
  );
}
