"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/toast";
import { Badge, Dialog, Field, FormError, Loaded, PageHeader, Section, SubmitButton } from "@/components/ui";
import { api, type EmailSettings } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";
import { CopyText } from "../_components/copy-text";
import { notBlank } from "../_components/list-editor";

type Template = EmailSettings["templates"][number];

export function EmailSettingsPage() {
  const { slug } = useWorkspace();
  const settings = useQuery(`email:${slug}`, () => api.settings.email(slug));
  return (
    <>
      <PageHeader title="Email" description="Turn emails into tickets, and choose what your own emails say." />
      <Loaded query={settings}>
        {(data) => (
          <div className="grid gap-6">
            <Receiving settings={data} />
            <Signature settings={data} />
            <Templates settings={data} />
          </div>
        )}
      </Loaded>
    </>
  );
}

function Receiving({ settings }: { settings: EmailSettings }) {
  const { slug, org } = useWorkspace();
  return (
    <Section
      title="Receiving email"
      description="Forward your support mailbox to SISTEAM and every email becomes a ticket."
      actions={settings.forwardingVerified ? <Badge>Forwarding verified</Badge> : <Badge className="bg-sun-soft text-night">Forwarding not verified yet</Badge>}
    >
      <div className="grid gap-5">
        <div>
          <p className="font-medium">Support address</p>
          <p className="[overflow-wrap:anywhere]">{org.supportEmail}</p>
          <Link href={`/app/${slug}/settings/general`} className="text-link inline-flex min-h-11 items-center">
            Change it in General
          </Link>
        </div>
        <div className="grid gap-1.5">
          <p className="font-medium">Forward it to</p>
          <CopyText value={settings.inboundAddress} action="Copy address" />
        </div>
        <div>
          <h3 className="font-medium">How to set up forwarding</h3>
          <ol className="mt-1.5 grid max-w-prose list-decimal gap-1.5 pl-5">
            <li>
              Log in to the mailbox of <span className="[overflow-wrap:anywhere]">{org.supportEmail}</span> and open its settings.
            </li>
            <li>Find forwarding. In Gmail it is under Forwarding and POP/IMAP, in Outlook under Mail, then Forwarding.</li>
            <li>Paste the address above, keep a copy of each email in the mailbox, and save.</li>
            <li>If your mail provider asks you to confirm the address, follow its message.</li>
            <li>From another account, send an email to your support address and check that it appears in Tickets.</li>
          </ol>
        </div>
      </div>
    </Section>
  );
}

function Signature({ settings }: { settings: EmailSettings }) {
  const { slug } = useWorkspace();
  const save = useAction(async (signature: string) => {
    await api.settings.saveEmail(slug, { signature, templates: settings.templates });
    toast("Signature saved");
  });
  return (
    <Section title="Signature" description="Added at the end of every email to a requester.">
      <form
        className="grid max-w-xl gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.run(String(new FormData(e.currentTarget).get("signature")));
        }}
      >
        <Field label="Signature text">{(p) => <textarea {...p} name="signature" rows={3} className="input" defaultValue={settings.signature} />}</Field>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save signature
        </SubmitButton>
      </form>
    </Section>
  );
}

function Templates({ settings }: { settings: EmailSettings }) {
  const [editing, setEditing] = useState<Template | null>(null);
  return (
    <Section title="Templates" description="The emails SISTEAM sends to requesters for you.">
      <ul className="divide-y divide-line border-y border-line">
        {settings.templates.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <div className="min-w-0 flex-[1_1_14rem]">
              <p className="font-medium">{t.name}</p>
              <p className="text-muted [overflow-wrap:anywhere]">{t.subject}</p>
            </div>
            <button type="button" aria-label={`Edit ${t.name}`} className="btn px-3 text-teal hover:bg-teal-soft" onClick={() => setEditing(t)}>
              Edit
            </button>
          </li>
        ))}
      </ul>
      <Dialog wide open={editing !== null} onClose={() => setEditing(null)} title={`Edit template: ${editing?.name}`}>
        {editing && <TemplateForm template={editing} settings={settings} onDone={() => setEditing(null)} />}
      </Dialog>
    </Section>
  );
}

function TemplateForm({ template, settings, onDone }: { template: Template; settings: EmailSettings; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const save = useAction(async () => {
    await api.settings.saveEmail(slug, {
      signature: settings.signature,
      templates: settings.templates.map((t) => (t.id === template.id ? { ...t, subject, body } : t)),
    });
    toast("Template saved");
    onDone();
  });

  const samples: Record<string, string> = {
    "requester.name": "Liza Tan",
    "ticket.number": "1042",
    "ticket.subject": "Wrong items in my order",
    "ticket.url": `${window.location.origin}/portal/${slug}/tickets/1042`,
    ...(template.id === "reply" && { "message.body": "We are sending the right items today." }),
    ...(template.id === "resolved" && { "ticket.ratingUrl": `${window.location.origin}/portal/${slug}/tickets/1042` }),
  };
  const fill = (text: string) => text.replace(/{{\s*([\w.]+)\s*}}/g, (whole, name) => samples[name] ?? whole);
  const unknown = [...new Set(fill(`${subject}\n${body}`).match(/{{.*?}}/g))];

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <Field label="Subject">{(p) => <input {...p} {...notBlank} className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field>
      <Field label="Body" error={unknown.length ? `These are not in the list below, so they may be sent as written: ${unknown.join(", ")}` : null}>
        {(p) => <textarea {...p} required rows={8} className="input" value={body} onChange={(e) => setBody(e.target.value)} />}
      </Field>
      <div>
        <p className="font-medium">Variables you can use</p>
        <p className="text-sm text-muted">Each one is replaced with the details of the ticket.</p>
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {Object.keys(samples).map((name) => (
            <li key={name}>
              <code className="rounded bg-mist px-2 py-1 text-sm break-all">{`{{${name}}}`}</code>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="font-medium">Preview with sample values</p>
        <div className="mt-1.5 rounded-lg border border-line p-4 [overflow-wrap:anywhere]">
          <p className="border-b border-line pb-3 font-semibold">{fill(subject)}</p>
          <p className="pt-3 whitespace-pre-wrap">{fill(body)}</p>
          {settings.signature && <p className="mt-4 whitespace-pre-wrap text-muted">{settings.signature}</p>}
        </div>
      </div>
      <FormError error={save.error} />
      <SubmitButton pending={save.pending} className="btn btn-primary justify-self-end">
        Save template
      </SubmitButton>
    </form>
  );
}
