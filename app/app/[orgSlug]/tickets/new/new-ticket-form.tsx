"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { AttachmentInput } from "@/components/ticket";
import { toast } from "@/components/toast";
import { Field, FormError, Loaded, PageHeader, SubmitButton } from "@/components/ui";
import { api, type Attachment, type Priority } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { priorities } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { CustomFieldInput, TagInput } from "../fields";
import { parseTicketNumber } from "../filters";
import { useDesk, type Desk } from "../use-desk";

export function NewTicketForm() {
  const desk = useDesk();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New ticket" description="Create a ticket for someone who called, wrote or asked in person." />
      <Loaded query={desk}>{(data) => <Form desk={data} />}</Loaded>
    </div>
  );
}

function Form({ desk }: { desk: Desk }) {
  const { slug, me } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const followUpTo = parseTicketNumber(params.get("followUp") ?? "") ?? undefined;
  const contacts = useQuery(`contacts:${slug}`, () => api.contacts.list(slug));
  const peopleId = useId();
  const [values, setValues] = useState(() => ({
    requesterEmail: params.get("requester") ?? "",
    subject: "",
    description: "",
    categoryId: "",
    priority: "normal" as Priority,
    assigneeId: "",
  }));
  const [tags, setTags] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Attachment[]>([]);
  const [created, setCreated] = useState(false);
  const set = (change: Partial<typeof values>) => setValues((v) => ({ ...v, ...change }));

  const create = useAction(async () => {
    const ticket = await api.tickets.create(slug, {
      ...values,
      requesterEmail: values.requesterEmail.trim(),
      subject: values.subject.trim(),
      description: values.description.trim(),
      categoryId: values.categoryId || null,
      assigneeId: values.assigneeId || null,
      tags,
      customFields,
      attachmentIds: files.map((f) => f.id),
      followUpTo,
    });
    // The form stays on screen until the ticket opens; it must not send again.
    setCreated(true);
    toast("Ticket created");
    router.push(`/app/${slug}/tickets/${ticket.number}`);
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!created) create.run();
  }
  // One entry per address: members are often contacts too.
  const people = new Map([...desk.members, ...(contacts.data ?? [])].map((p) => [p.email, p.name]));
  // Spaces alone pass "required".
  const hasText = ".*\\S.*";

  return (
    <form onSubmit={onSubmit} className="grid gap-5 rounded-xl border border-line bg-surface p-4 sm:p-6">
      {followUpTo && (
        <p className="rounded-lg bg-sun-soft px-4 py-3">
          This is a follow-up to{" "}
          <Link href={`/app/${slug}/tickets/${followUpTo}`} className="text-link">
            ticket #{followUpTo}
          </Link>
          . Both tickets will be linked.
        </p>
      )}
      <Field label="Requester email" hint="Choose a contact or member, or enter a new address.">
        {(p) => (
          <>
            <input {...p} type="email" required autoComplete="off" list={peopleId} className="input" value={values.requesterEmail} onChange={(e) => set({ requesterEmail: e.target.value })} />
            <datalist id={peopleId}>
              {[...people].map(([email, name]) => (
                <option key={email} value={email}>
                  {name}
                </option>
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Subject">
        {(p) => <input {...p} required pattern={hasText} title="Enter a subject" maxLength={200} autoComplete="off" className="input" value={values.subject} onChange={(e) => set({ subject: e.target.value })} />}
      </Field>
      <Field label="Description" hint="The requester sees this as the first message.">
        {(p) => (
          <textarea
            {...p}
            required
            rows={7}
            className="input"
            value={values.description}
            onChange={(e) => {
              e.target.setCustomValidity(e.target.value && !e.target.value.trim() ? "Enter a description" : "");
              set({ description: e.target.value });
            }}
          />
        )}
      </Field>
      <AttachmentInput slug={slug} value={files} onChange={setFiles} />
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Category">
          {(p) => (
            <select {...p} className="input" value={values.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
              <option value="">No category</option>
              {desk.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Priority">
          {(p) => (
            <select {...p} className="input" value={values.priority} onChange={(e) => set({ priority: e.target.value as Priority })}>
              {priorities.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Assignee">
          {(p) => (
            <select {...p} className="input" value={values.assigneeId} onChange={(e) => set({ assigneeId: e.target.value })}>
              <option value="">Unassigned</option>
              <option value={me.id}>{me.name} (you)</option>
              {desk.staff.filter((m) => m.id !== me.id).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <TagInput value={tags} tags={desk.tags} onChange={setTags} />
      {desk.customFields.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2">
          {desk.customFields.map((f) => (
            <CustomFieldInput key={f.id} field={f} value={customFields[f.id] ?? ""} onChange={(value) => setCustomFields((c) => ({ ...c, [f.id]: value }))} />
          ))}
        </div>
      )}
      <FormError error={create.error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Link href={`/app/${slug}/tickets`} className="btn btn-quiet">
          Cancel
        </Link>
        <SubmitButton pending={create.pending || created}>Create ticket</SubmitButton>
      </div>
    </form>
  );
}
