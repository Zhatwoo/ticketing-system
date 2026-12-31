"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AttachmentInput } from "@/components/ticket";
import { toast } from "@/components/toast";
import { Check, Dialog, EmptyState, Field, FormError, Loaded, SubmitButton } from "@/components/ui";
import { api, ApiError, type Attachment, type CannedReply, type Member, type Priority, type TicketDetail, type TicketStatus } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { priorityLabel, statusLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { readSession, writeSession } from "../browser";
import { addText, matchPeople, mentionAt, movesAfterReply, parseDraft, statusAfterReply, type Mode } from "./draft";

type After = { status: TicketStatus | null; priority: Priority | null; note: string };
const nothingAfter: After = { status: null, priority: null, note: "" };

export function Composer({ ticket, staff }: { ticket: TicketDetail; staff: Member[] }) {
  const { slug, me } = useWorkspace();
  const key = `draft:${me.id}:${slug}:${ticket.number}`;
  const [draft, setDraft] = useState(() => parseDraft(readSession(key)));
  const [files, setFiles] = useState<Record<Mode, Attachment[]>>({ reply: [], note: [] });
  const [after, setAfter] = useState(nothingAfter);
  const [picking, setPicking] = useState(false);
  const [blank, setBlank] = useState(false);

  useEffect(() => writeSession(key, draft.reply || draft.note ? JSON.stringify(draft) : ""), [key, draft]);

  const closed = ticket.status === "closed";
  const mode = closed ? "note" : draft.mode;
  const isNote = mode === "note";
  const text = draft[mode];
  const moves = movesAfterReply(ticket.status);
  // The ticket may have moved since the choice was made.
  const status = (!isNote && moves.find((m) => m.id === after.status)?.id) || null;
  const priority = !isNote && after.priority !== ticket.priority ? after.priority : null;

  function setText(value: string) {
    setBlank(false);
    setDraft((d) => ({ ...d, [mode]: value }));
  }

  const send = useAction(async () => {
    const sent = files[mode].map((f) => f.id);
    await api.tickets.reply(slug, ticket.number, { body: text.trim(), isInternal: isNote, attachmentIds: sent });
    // From here on the message exists, so a later failure must not leave it ready to send again.
    setDraft((d) => ({ ...d, [mode]: "" }));
    setFiles((f) => ({ ...f, [mode]: f[mode].filter((file) => !sent.includes(file.id)) }));
    if (!isNote) setAfter(nothingAfter);
    toast(isNote ? "Note added" : "Reply sent");
    if (status || priority)
      try {
        await api.tickets.update(slug, ticket.number, { ...(status && { status }), ...(priority && { priority }) });
      } catch (e) {
        const what = [status && "status", priority && "priority"].filter(Boolean).join(" and ");
        throw new ApiError(e instanceof ApiError ? e.statusCode : 0, "partly_done", `Your reply was sent, but the ${what} did not change. ${e instanceof Error ? e.message : ""}`);
      }
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (text.trim()) send.run();
    else setBlank(true);
  }

  function insert(reply: CannedReply) {
    setPicking(false);
    setText(addText(text, reply.body));
    const allowed = !reply.setStatus || moves.some((m) => m.id === reply.setStatus);
    const same = reply.setStatus === statusAfterReply(ticket.status);
    setAfter((a) => ({
      status: reply.setStatus && allowed ? reply.setStatus : a.status,
      priority: reply.setPriority ?? a.priority,
      note: reply.setStatus && !allowed && !same ? `"${reply.name}" also sets the status to ${statusLabel[reply.setStatus]}, but this ticket cannot go there from ${statusLabel[ticket.status]}.` : "",
    }));
  }

  return (
    <section id="composer" aria-label={closed ? "Add an internal note" : "Reply or add a note"} className={`rounded-xl border p-4 sm:p-6 ${isNote ? "border-sun bg-sun-soft" : "border-line bg-surface"}`}>
      {closed && (
        <div className="mb-5 grid gap-3 rounded-lg bg-surface p-4">
          <p>This ticket is closed, so no public reply can be sent. Create a follow-up ticket to write to {ticket.requester.name} again. You can still add an internal note.</p>
          <Link href={`/app/${slug}/tickets/new?requester=${encodeURIComponent(ticket.requester.email)}&followUp=${ticket.number}`} className="btn btn-primary justify-self-start">
            Create follow-up ticket
          </Link>
          {draft.reply && (
            <div>
              <p className="font-medium">Your unsent reply</p>
              <p className="mt-1 break-words whitespace-pre-wrap">{draft.reply}</p>
            </div>
          )}
        </div>
      )}
      <form onSubmit={onSubmit} className="grid gap-4">
        {!closed && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Who can see this message</legend>
            <ModeOption label="Public reply" checked={!isNote} onChoose={() => setDraft((d) => ({ ...d, mode: "reply" }))} color="has-checked:bg-teal has-checked:text-white" />
            <ModeOption label="Internal note" checked={isNote} onChoose={() => setDraft((d) => ({ ...d, mode: "note" }))} color="has-checked:bg-sun has-checked:text-night" />
          </fieldset>
        )}
        <MessageField
          key={mode}
          label={isNote ? "Note for your team, hidden from the requester" : `Reply to ${ticket.requester.name}`}
          hint={isNote ? "Type @ to mention someone." : undefined}
          error={blank ? (isNote ? "Write the note first." : "Write the reply first.") : null}
          value={text}
          onChange={setText}
          // Typing during sending would be cleared together with the sent text.
          readOnly={send.pending}
          people={isNote ? staff.filter((m) => m.id !== me.id) : []}
        />
        <div className="flex flex-wrap items-start gap-2">
          <AttachmentInput key={mode} slug={slug} value={files[mode]} onChange={(update) => setFiles((f) => ({ ...f, [mode]: update(f[mode]) }))} />
          {!isNote && (
            <button type="button" className="btn btn-quiet px-4" onClick={() => setPicking(true)}>
              Use canned reply
            </button>
          )}
        </div>
        {!isNote && after.note && <p className="rounded-lg bg-sun-soft px-4 py-3">{after.note}</p>}
        {!isNote && after.priority && after.priority !== ticket.priority && (
          <Check label={`Set the priority to ${priorityLabel[after.priority]} after sending`} checked onChange={() => setAfter((a) => ({ ...a, priority: null }))} />
        )}
        <FormError error={send.error} />
        <div className="flex flex-wrap items-end justify-end gap-3">
          {!isNote && moves.length > 0 && (
            <label className="grid min-w-52 flex-1 gap-1.5 font-medium sm:flex-none">
              After sending
              <select className="input" value={status ?? ""} onChange={(e) => setAfter((a) => ({ ...a, note: "", status: moves.find((m) => m.id === e.target.value)?.id ?? null }))}>
                <option value="">Keep as {statusLabel[statusAfterReply(ticket.status)]}</option>
                {moves.map((m) => (
                  <option key={m.id} value={m.id}>
                    Set to {m.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <SubmitButton pending={send.pending} className={`btn ${isNote ? "btn-sun border border-night" : "btn-primary"}`}>
            {isNote ? "Add note" : status ? `Send as ${statusLabel[status].toLowerCase()}` : "Send reply"}
          </SubmitButton>
        </div>
      </form>
      <Dialog open={picking} onClose={() => setPicking(false)} title="Canned replies" wide>
        <ReplyPicker slug={slug} onPick={insert} />
      </Dialog>
    </section>
  );
}

function ModeOption({ label, checked, onChoose, color }: { label: string; checked: boolean; onChoose: () => void; color: string }) {
  return (
    <label className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-teal ${color}`}>
      <input type="radio" name="message-mode" checked={checked} onChange={onChoose} className="size-4 accent-night outline-none" />
      {label}
    </label>
  );
}

function ReplyPicker({ slug, onPick }: { slug: string; onPick: (reply: CannedReply) => void }) {
  const replies = useQuery(`canned-replies:${slug}`, () => api.cannedReplies.list(slug));
  const [search, setSearch] = useState("");
  return (
    <Loaded query={replies}>
      {(all) => {
        if (!all.length) return <EmptyState title="No canned replies yet">An owner or admin can add them under Settings, Ticketing.</EmptyState>;
        const found = all.filter((r) => `${r.name} ${r.body}`.toLowerCase().includes(search.trim().toLowerCase()));
        return (
          <div className="grid gap-4">
            <Field label="Search canned replies">{(p) => <input {...p} type="search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} />}</Field>
            <ul className="grid gap-2">
              {found.map((r) => {
                const effects = [r.setStatus && `status to ${statusLabel[r.setStatus]}`, r.setPriority && `priority to ${priorityLabel[r.setPriority]}`].filter(Boolean).join(" and ");
                return (
                  <li key={r.id}>
                    <button type="button" className="grid w-full gap-1 rounded-lg border border-line p-4 text-left hover:bg-mist" onClick={() => onPick(r)}>
                      <span className="font-semibold break-words">{r.name}</span>
                      <span className="line-clamp-3 break-words text-muted">{r.body}</span>
                      {effects && <span className="text-sm font-medium">Also sets the {effects}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            {found.length === 0 && <p className="text-muted">No canned reply matches this search.</p>}
          </div>
        );
      }}
    </Loaded>
  );
}

/** A textarea that suggests names after "@". `people` is empty where mentions make no sense. */
function MessageField({ label, hint, error, value, onChange, readOnly, people }: { label: string; hint?: string; error: string | null; value: string; onChange: (value: string) => void; readOnly: boolean; people: Member[] }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const [caret, setCaret] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  const mention = caret !== null && people.length > 0 ? mentionAt(value, caret) : null;
  const matches = mention && mention.start !== dismissedAt ? matchPeople(people, mention.query) : [];
  const open = matches.length > 0 && !readOnly;
  const index = Math.min(active, matches.length - 1);

  function choose(person: Member) {
    const el = area.current;
    if (!el || !mention || caret === null) return;
    // Editing the field itself keeps the cursor right behind the inserted name.
    el.setRangeText(`@${person.name} `, mention.start, caret, "end");
    onChange(el.value);
    setCaret(el.selectionStart);
    setActive(0);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!open || e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") setActive((index + 1) % matches.length);
    else if (e.key === "ArrowUp") setActive((index - 1 + matches.length) % matches.length);
    else if (e.key === "Enter" || e.key === "Tab") choose(matches[index]);
    else if (e.key === "Escape") setDismissedAt(mention?.start ?? null);
    else return;
    e.preventDefault();
  }

  return (
    <Field label={label} hint={hint} error={error}>
      {(p) => (
        <div className="relative">
          <textarea
            {...p}
            ref={area}
            rows={6}
            className="input field-sizing-content max-h-[60vh] min-h-36"
            value={value}
            readOnly={readOnly}
            aria-autocomplete={people.length ? "list" : undefined}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={open ? `${listId}-${index}` : undefined}
            onChange={(e) => {
              onChange(e.target.value);
              setCaret(e.target.selectionStart);
              setActive(0);
              // A dismissed "@" stays quiet until it is removed.
              if (dismissedAt !== null && e.target.value[dismissedAt] !== "@") setDismissedAt(null);
            }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
            onBlur={() => setCaret(null)}
            onKeyDown={onKeyDown}
          />
          <p role="status" className="sr-only">
            {open && `${matches.length} ${matches.length === 1 ? "person" : "people"} found. Use the up and down arrows, then Enter.`}
          </p>
          {open && (
            <ul id={listId} role="listbox" aria-label="People to mention" className="absolute inset-x-0 top-full z-10 mt-1 max-w-sm overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
              {matches.map((m, i) => (
                <li
                  key={m.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === index}
                  className={`flex min-h-11 cursor-pointer items-center px-4 font-medium ${i === index ? "bg-teal text-white" : "hover:bg-mist"}`}
                  // Keeps the cursor in the text.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(m)}
                >
                  <span className="truncate">{m.name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Field>
  );
}
