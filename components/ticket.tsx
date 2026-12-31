"use client";

import { useEffect, useId, useRef, useState } from "react";
import { api, type Attachment, type Ticket, type TicketMessage } from "@/lib/api";
import { formatBytes, formatDateTime, formatRelative } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { acceptedFiles, firstResponseTimer, maxFileSize, resolutionTimer, timerState } from "@/lib/rules";
import { Avatar, Icon, Time } from "./ui";

/** The conversation. Requesters never receive internal messages from the API. */
export function Thread({ messages, meId }: { messages: TicketMessage[]; meId: string }) {
  return (
    <ol className="grid gap-4">
      {messages.map((m) => (
        <li key={m.id} className={`rounded-xl p-4 sm:p-5 ${m.isInternal ? "bg-sun-soft" : m.fromRequester ? "border border-line bg-surface" : "bg-teal-soft"}`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Avatar name={m.author.name} />
            <p className="font-semibold">{m.author.id === meId ? `${m.author.name} (you)` : m.author.name}</p>
            {m.isInternal && <p className="font-medium">Internal note, hidden from the requester</p>}
            <p className="text-sm text-muted sm:ml-auto">
              <Time at={m.createdAt} />
            </p>
          </div>
          <p className="mt-3 max-w-prose break-words whitespace-pre-wrap">{m.body}</p>
          {m.attachments.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {m.attachments.map((a) => (
                <li key={a.id}>
                  <a href={a.url} download={a.fileName} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-3 font-medium break-all hover:bg-mist">
                    <Icon name="clip" className="size-4" />
                    {a.fileName}
                    <span className="text-sm whitespace-nowrap text-muted">{formatBytes(a.size)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Uploads each file as soon as it is chosen; the form then sends only the ids. */
export function AttachmentInput({ slug, value, onChange }: { slug: string; value: Attachment[]; onChange: (update: (files: Attachment[]) => Attachment[]) => void }) {
  const id = useId();
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  // Holds back the form around it, so nothing is sent without its files.
  useEffect(() => input.current?.setCustomValidity(uploading > 0 ? "Wait until your files are uploaded." : ""), [uploading]);

  async function add(files: File[]) {
    setErrors([]);
    setUploading((n) => n + files.length);
    await Promise.all(
      files.map(async (file) => {
        try {
          if (file.size > maxFileSize) throw new Error(`it is larger than ${formatBytes(maxFileSize)}.`);
          const attachment = await api.attachments.upload(slug, file);
          onChange((current) => [...current, attachment]);
        } catch (e) {
          setErrors((current) => [...current, `${file.name} was not added: ${e instanceof Error ? e.message : "try again."}`]);
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <input
          ref={input}
          id={id}
          type="file"
          multiple
          accept={acceptedFiles}
          className="peer sr-only"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            // Lets the same file be chosen again after it was removed.
            e.target.value = "";
          }}
        />
        <label htmlFor={id} className="btn btn-quiet cursor-pointer gap-2 px-4 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-teal">
          <Icon name="clip" className="size-4" />
          Attach files
        </label>
        <p role="status" className="text-sm text-muted">
          {uploading > 0 ? `Uploading ${uploading} ${uploading === 1 ? "file" : "files"}` : `Up to ${formatBytes(maxFileSize)} each`}
        </p>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((a) => (
            <li key={a.id} className="flex items-center gap-1 rounded-lg border border-line bg-surface pl-3 break-all">
              {a.fileName}
              <button type="button" aria-label={`Remove ${a.fileName}`} className="icon-btn" onClick={() => onChange((current) => current.filter((x) => x.id !== a.id))}>
                <Icon name="close" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div role="alert">
        {errors.map((e) => (
          <p key={e} className="text-sm font-medium text-danger">
            {e}
          </p>
        ))}
      </div>
    </div>
  );
}

const timerText = {
  paused: () => "Paused while waiting for the requester",
  met: () => "Met",
  breached: (due: string) => `Overdue, was due ${due}`,
  at_risk: (due: string) => `Due ${due}`,
  on_track: (due: string) => `Due ${due}`,
};
/** One deadline in words. `kind` picks the first reply or the full resolution. */
export function SlaTimer({ ticket, kind }: { ticket: Ticket; kind: "response" | "resolution" }) {
  const now = useNow();
  const timer = kind === "response" ? firstResponseTimer(ticket) : resolutionTimer(ticket);
  const state = timerState(timer, now);
  if (!state || timer.dueAt === null) return <span className="text-muted">No deadline</span>;
  const missed = state === "breached" && timer.doneAt !== null;
  return (
    <span
      title={`Deadline: ${formatDateTime(timer.dueAt)}`}
      className={`font-medium ${state === "breached" ? "text-danger" : state === "at_risk" ? "rounded bg-sun px-1.5 text-night" : ""}`}
    >
      {missed ? "Missed" : timerText[state](formatRelative(timer.dueAt, now))}
    </span>
  );
}
/** The deadline that matters now: first reply until it is sent, then the resolution. */
export const NextDeadline = ({ ticket }: { ticket: Ticket }) => (
  <SlaTimer ticket={ticket} kind={ticket.firstRespondedAt === null && ticket.resolvedAt === null ? "response" : "resolution"} />
);
