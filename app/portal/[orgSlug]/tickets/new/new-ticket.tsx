"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AttachmentInput } from "@/components/ticket";
import { toast } from "@/components/toast";
import { EmptyState, Field, FormError, Loaded, PageHeader, SubmitButton } from "@/components/ui";
import { api, ApiError, type Attachment, type Category, type CustomField, type TicketDetail } from "@/lib/api";
import { useAction, useDebounced, useQuery } from "@/lib/hooks";
import { usePortal } from "@/lib/workspace";

export function NewTicket() {
  const { slug } = usePortal();
  const given = useSearchParams().get("followUp");
  const followUp = given && /^\d+$/.test(given) ? Number(given) : null;
  const data = useQuery(`portal-new-ticket:${slug}:${followUp}`, () =>
    Promise.all([api.categories.list(slug), api.customFields.list(slug), followUp === null ? null : api.tickets.get(slug, followUp)]),
  );

  return (
    <div className="mx-auto max-w-4xl text-lg">
      <PageHeader
        title={followUp === null ? "Submit a request" : "Send a follow-up ticket"}
        description={followUp === null ? "Tell us what is wrong or what you need. We reply in your ticket." : `We link it to ticket #${followUp}, so you do not have to explain everything again.`}
      />
      <Loaded query={data}>
        {([categories, fields, old]) => {
          const current = old && (old.mergedInto ?? (old.status === "closed" ? null : old.number));
          return current ? (
            <EmptyState
              title={`Continue in ticket #${current}`}
              action={
                <Link href={`/portal/${slug}/tickets/${current}`} className="btn btn-primary">
                  Open ticket #{current}
                </Link>
              }
            >
              You can still reply there, so you do not need a new ticket.
            </EmptyState>
          ) : (
            <NewTicketForm key={followUp} categories={categories} fields={fields} old={old} />
          );
        }}
      </Loaded>
    </div>
  );
}

type Draft = { subject: string; description: string; categoryId: string; customFields: Record<string, string>; attachments: Attachment[] };

function readDraft(key: string): Partial<Draft> {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

function NewTicketForm({ categories, fields, old }: { categories: Category[]; fields: CustomField[]; old: TicketDetail | null }) {
  const { slug, me } = usePortal();
  const router = useRouter();
  const draftKey = `ticket-draft:${slug}:${me!.id}:${old?.number ?? "new"}`;
  const [draft, setDraft] = useState<Draft>(() => ({
    subject: old ? `Follow-up: ${old.subject}` : "",
    description: "",
    categoryId: old?.categoryId ?? "",
    customFields: {},
    attachments: [],
    ...readDraft(draftKey),
  }));
  const set = (changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes }));
  // Stays true while the new ticket opens, so a second tap cannot send it twice.
  const [sent, setSent] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Storage can be blocked or full; the form works without a draft.
    }
  }, [draftKey, draft]);

  const send = useAction(async () => {
    if (!draft.description.trim()) throw new ApiError(0, "empty", "Describe your request first.");
    const ticket = await api.tickets.create(slug, {
      subject: draft.subject.trim(),
      description: draft.description.trim(),
      categoryId: draft.categoryId || null,
      customFields: Object.fromEntries(fields.flatMap((f) => (draft.customFields[f.id] ? [[f.id, draft.customFields[f.id]]] : []))),
      attachmentIds: draft.attachments.map((a) => a.id),
      followUpTo: old?.number,
    });
    setSent(true);
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      // Nothing was stored.
    }
    toast(`Request sent. Your ticket number is ${ticket.number}.`);
    router.push(`/portal/${slug}/tickets/${ticket.number}`);
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!sent) send.run();
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-x-8"
    >
      <Field label="Subject" hint="A few words, for example: I can't log in">
        {(p) => <input {...p} className="input" value={draft.subject} onChange={(e) => set({ subject: e.target.value })} pattern=".*\S.*" title="Write a short subject" required />}
      </Field>
      <Suggestions subject={draft.subject} />
      <div className="grid content-start gap-6 lg:col-start-1">
        <Field label="Description" hint="What happened, and what did you expect?">
          {(p) => <textarea {...p} rows={7} className="input" value={draft.description} onChange={(e) => set({ description: e.target.value })} required />}
        </Field>
        {categories.length > 0 && (
          <Field label="Category (optional)">
            {(p) => (
              <select {...p} className="input" value={draft.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
                <option value="">I am not sure</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {fields.map((f) => (
          <Field key={f.id} label={f.required ? f.label : `${f.label} (optional)`}>
            {(p) => {
              const control = {
                ...p,
                className: "input",
                required: f.required,
                value: draft.customFields[f.id] ?? "",
                onChange: (e: { target: { value: string } }) => set({ customFields: { ...draft.customFields, [f.id]: e.target.value } }),
              };
              return f.type === "select" ? (
                <select {...control}>
                  <option value="">Choose one</option>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input {...control} type={f.type} step={f.type === "number" ? "any" : undefined} />
              );
            }}
          </Field>
        ))}
        <div role="group" aria-labelledby="files" className="grid gap-1.5">
          <p id="files" className="font-medium">
            Files or photos (optional)
          </p>
          <AttachmentInput slug={slug} value={draft.attachments} onChange={(update) => setDraft((d) => ({ ...d, attachments: update(d.attachments) }))} />
        </div>
        <FormError error={send.error} />
        <SubmitButton pending={send.pending || sent} className="btn btn-primary sm:justify-self-start">
          Send request
        </SubmitButton>
      </div>
    </form>
  );
}

/** Beside the form on wide screens, under the subject on a phone. */
function Suggestions({ subject }: { subject: string }) {
  const { slug } = usePortal();
  const q = useDebounced(subject.trim(), 400);
  const found = useQuery(q.length > 2 ? `portal-suggest:${slug}:${q}` : null, () => api.portal.articles(slug, q));
  const articles = q.length > 2 ? (found.data ?? found.previous ?? []).slice(0, 3) : [];

  return (
    <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <p role="status" className={articles.length ? "mb-2 font-medium" : "sr-only"}>
        {articles.length > 0 && "These articles may already help"}
      </p>
      {articles.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {articles.map((a) => (
            <li key={a.id}>
              <a href={`/portal/${slug}/kb/${a.slug}`} target="_blank" className="block px-4 py-3 -outline-offset-2 hover:bg-mist">
                <span className="block font-medium break-words text-teal">{a.title}</span>
                <span className="block text-sm text-muted">Opens in a new tab</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
