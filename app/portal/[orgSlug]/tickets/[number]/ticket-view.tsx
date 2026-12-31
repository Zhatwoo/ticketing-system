"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AttachmentInput, Thread } from "@/components/ticket";
import { toast } from "@/components/toast";
import { Badge, ConfirmDialog, Field, FormError, Loaded, PageHeader, Section, SubmitButton, Time } from "@/components/ui";
import { api, ApiError, type Attachment, type TicketDetail } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { isStaff } from "@/lib/rules";
import { usePortal } from "@/lib/workspace";
import { statusText, TicketRows } from "../shared";

export function TicketView() {
  const { slug } = usePortal();
  const number = Number(useParams<{ number: string }>().number);
  const ticket = useQuery(`portal-ticket:${slug}:${number}`, () => api.tickets.get(slug, number));
  return (
    <div className="mx-auto max-w-3xl text-lg">
      <Link href={`/portal/${slug}/tickets`} className="text-link mb-3 inline-block py-2">
        Back to my tickets
      </Link>
      <Loaded query={ticket}>{(t) => <Conversation key={t.number} ticket={t} />}</Loaded>
    </div>
  );
}

function Conversation({ ticket }: { ticket: TicketDetail }) {
  const { slug, me, role } = usePortal();
  const merged = ticket.mergedInto !== null;
  const done = ticket.status === "resolved" || ticket.status === "closed";

  return (
    <>
      <PageHeader
        title={ticket.subject}
        description={
          <>
            Ticket #{ticket.number}, sent <Time at={ticket.createdAt} />
          </>
        }
      />
      <div className="grid gap-8">
        {isStaff(role!) && (
          <p>
            You work here.{" "}
            <Link href={`/app/${slug}/tickets/${ticket.number}`} className="text-link inline-block py-2">
              Open this ticket in the workspace
            </Link>
          </p>
        )}
        {merged ? (
          <div className="grid justify-items-start gap-4 rounded-xl bg-sun-soft p-4 text-night sm:p-6">
            <p>We joined this ticket with ticket #{ticket.mergedInto}, because both are about the same thing. Please continue there.</p>
            <Link href={`/portal/${slug}/tickets/${ticket.mergedInto}`} className="btn btn-primary">
              Open ticket #{ticket.mergedInto}
            </Link>
          </div>
        ) : (
          <StatusPanel ticket={ticket} />
        )}
        {!merged && done && ticket.requester.email === me!.email && <Rating ticket={ticket} />}
        <section aria-labelledby="conversation">
          <h2 id="conversation" className="mb-3 text-xl">
            Conversation
          </h2>
          {/* Staff may open the portal too, and the API sends them internal notes. */}
          <Thread messages={ticket.messages.filter((m) => !m.isInternal)} meId={me!.id} />
        </section>
        {!merged && ticket.status !== "closed" && <ReplyForm ticket={ticket} />}
        {ticket.linked.length > 0 && (
          <section aria-labelledby="linked">
            <h2 id="linked" className="mb-3 text-xl">
              Related tickets
            </h2>
            <TicketRows slug={slug} tickets={ticket.linked} />
          </section>
        )}
      </div>
    </>
  );
}

function StatusPanel({ ticket }: { ticket: TicketDetail }) {
  const { slug } = usePortal();
  const [closing, setClosing] = useState(false);
  const reopen = useAction(async () => {
    await api.tickets.reopen(slug, ticket.number);
    toast("Ticket reopened");
  });
  const { label, hint, color } = statusText[ticket.status];

  return (
    <section aria-label="Status" className="rounded-xl border border-line bg-surface p-4 sm:p-6">
      <Badge className={color}>{label}</Badge>
      <p className="mt-2 max-w-prose">{hint}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {ticket.status === "closed" ? (
          <Link href={`/portal/${slug}/tickets/new?followUp=${ticket.number}`} className="btn btn-primary">
            Send a follow-up
          </Link>
        ) : ticket.status === "resolved" ? (
          <SubmitButton type="button" className="btn btn-quiet" pending={reopen.pending} onClick={() => reopen.run()}>
            Reopen ticket
          </SubmitButton>
        ) : (
          <>
            {ticket.status === "pending" && (
              <a href="#reply" className="btn btn-primary">
                Write a reply
              </a>
            )}
            <button type="button" onClick={() => setClosing(true)} className="btn btn-quiet">
              My problem is solved
            </button>
          </>
        )}
        <FormError error={reopen.error} />
      </div>
      <ConfirmDialog
        open={closing}
        onClose={() => setClosing(false)}
        title="Close this ticket?"
        confirm="Close ticket"
        action={async () => {
          await api.tickets.close(slug, ticket.number);
          toast("Ticket closed");
        }}
      >
        Support will stop working on it. You cannot reply to or reopen a closed ticket, but you can send a follow-up.
      </ConfirmDialog>
    </section>
  );
}

function ReplyForm({ ticket }: { ticket: TicketDetail }) {
  const { slug } = usePortal();
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const reply = useAction(async () => {
    if (!body.trim()) throw new ApiError(0, "empty", "Write a reply first.");
    await api.tickets.reply(slug, ticket.number, { body: body.trim(), isInternal: false, attachmentIds: files.map((f) => f.id) });
    setBody("");
    setFiles([]);
    toast("Reply sent");
  });

  return (
    <form
      id="reply"
      onSubmit={(e) => {
        e.preventDefault();
        reply.run();
      }}
      className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:p-6"
    >
      <Field label="Your reply" hint={ticket.status === "resolved" ? "Sending a reply reopens this ticket." : undefined}>
        {/* Read-only while sending, so nothing typed in between is cleared with the sent text. */}
        {(p) => <textarea {...p} rows={5} className="input" value={body} onChange={(e) => setBody(e.target.value)} readOnly={reply.pending} required />}
      </Field>
      <AttachmentInput slug={slug} value={files} onChange={setFiles} />
      <FormError error={reply.error} />
      <SubmitButton pending={reply.pending} className="btn btn-primary sm:justify-self-start">
        Send reply
      </SubmitButton>
    </form>
  );
}

const scores = ["Very bad", "Bad", "Okay", "Good", "Very good"];

function Rating({ ticket }: { ticket: TicketDetail }) {
  const { slug } = usePortal();
  const rate = useAction(async (form: FormData) => {
    await api.tickets.rate(slug, ticket.number, { score: Number(form.get("score")), comment: String(form.get("comment")).trim() });
    toast("Rating sent");
  });

  if (ticket.rating)
    return (
      <Section title="Thank you for your rating">
        <p>You rated our help: {scores[ticket.rating.score - 1]}.</p>
        {ticket.rating.comment && <p className="mt-2 break-words whitespace-pre-wrap text-muted">{ticket.rating.comment}</p>}
      </Section>
    );

  return (
    <Section title="How did we do?">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          rate.run(new FormData(e.currentTarget));
        }}
        className="grid gap-5"
      >
        <fieldset>
          <legend className="mb-2 font-medium">Your rating</legend>
          <div className="grid gap-2 sm:flex sm:flex-wrap">
            {scores.map((label, i) => (
              <label key={label} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 has-checked:border-teal has-checked:bg-teal-soft">
                <input type="radio" name="score" value={i + 1} required className="size-5 shrink-0" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Comment (optional)">{(p) => <textarea {...p} name="comment" rows={3} className="input" />}</Field>
        <FormError error={rate.error} />
        <SubmitButton pending={rate.pending} className="btn btn-primary sm:justify-self-start">
          Send rating
        </SubmitButton>
      </form>
    </Section>
  );
}
