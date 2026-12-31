"use client";

import { useState } from "react";
import { toast } from "@/components/toast";
import { Check, ConfirmDialog, Dialog, EmptyState, Field, FormError, Loaded, PageHeader, Section, SubmitButton, Time } from "@/components/ui";
import { PlanGate } from "@/components/workspace-shell";
import { api, type ApiKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAction, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";
import { CopyText } from "../_components/copy-text";
import { ActiveSwitch, ListEditor, notBlank } from "../_components/list-editor";

const events = [
  { id: "ticket.created", label: "A ticket is created" },
  { id: "ticket.updated", label: "A ticket is updated" },
  { id: "ticket.replied", label: "Someone replies to a ticket" },
  { id: "ticket.resolved", label: "A ticket is resolved" },
];

export function IntegrationSettings() {
  const { slug } = useWorkspace();
  return (
    <>
      <PageHeader title="Integrations" description="Connect your own tools to SISTEAM." />
      <div className="grid gap-6">
        <PlanGate feature="api" name="API access">
          <ApiKeys />
        </PlanGate>
        <PlanGate feature="webhooks" name="Webhooks">
          <ListEditor
            title="Webhooks"
            description="SISTEAM sends a message to your address when something happens to a ticket."
            noun="webhook"
            empty="Add the https address that should hear about ticket changes."
            removeNote="This address stops getting messages."
            source={api.webhooks}
            blank={{ url: "", events: ["ticket.created"], isActive: true }}
            label={(w) => w.url}
            detail={(w) => w.events.join(", ")}
            controls={(w) => (
              <ActiveSwitch
                name={w.url}
                isActive={w.isActive}
                save={async (isActive) => {
                  await api.webhooks.update(slug, w.id, { isActive });
                  toast(isActive ? "Webhook turned on" : "Webhook turned off");
                }}
              />
            )}
            fields={(draft, change) => (
              <>
                <Field label="Address" hint="It must start with https://">
                  {(p) => (
                    <input {...p} type="url" required pattern="https://.+" title="Use an address that starts with https://" placeholder="https://example.com/hooks" className="input" value={draft.url} onChange={(e) => change({ url: e.target.value })} />
                  )}
                </Field>
                <fieldset>
                  <legend className="font-medium">Send a message when</legend>
                  {events.map((event, i) => (
                    <Check
                      key={event.id}
                      label={event.label}
                      hint={event.id}
                      checked={draft.events.includes(event.id)}
                      onChange={(e) => change({ events: e.target.checked ? [...draft.events, event.id] : draft.events.filter((id) => id !== event.id) })}
                      ref={i === 0 ? (el) => el?.setCustomValidity(draft.events.length ? "" : "Choose at least one event.") : undefined}
                    />
                  ))}
                </fieldset>
              </>
            )}
          />
        </PlanGate>
      </div>
    </>
  );
}

function ApiKeys() {
  const { slug } = useWorkspace();
  const keys = useQuery(`api-keys:${slug}`, () => api.apiKeys.list(slug));
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  return (
    <Section
      title="API keys"
      description="A key lets another program read and change this company's tickets. Give each program its own."
      actions={
        <button type="button" className="btn btn-quiet" onClick={() => setCreating(true)}>
          Create key
        </button>
      }
    >
      <Loaded query={keys}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState title="No API keys yet">Create one when a program needs to use SISTEAM.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Starts with</th>
                    <th scope="col">Created</th>
                    <th scope="col">Last used</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((key) => (
                    <tr key={key.id}>
                      <td className="min-w-40 font-medium [overflow-wrap:anywhere]">{key.name}</td>
                      <td>
                        <code>{key.prefix}</code>
                      </td>
                      <td className="whitespace-nowrap">{formatDate(key.createdAt)}</td>
                      <td className="whitespace-nowrap">{key.lastUsedAt ? <Time at={key.lastUsedAt} /> : "Never"}</td>
                      <td className="text-right">
                        <button type="button" aria-label={`Revoke ${key.name}`} className="btn px-3 text-danger hover:bg-danger-soft" onClick={() => setRevoking(key)}>
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Loaded>
      <Dialog open={creating} onClose={() => setCreating(false)} title="Create API key">
        <KeyForm onDone={() => setCreating(false)} />
      </Dialog>
      <ConfirmDialog
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title="Revoke this key?"
        confirm="Revoke key"
        danger
        action={async () => {
          await api.apiKeys.revoke(slug, revoking!.id);
          toast("Key revoked");
        }}
      >
        Programs that use <span className="font-medium text-ink [overflow-wrap:anywhere]">{revoking?.name}</span> lose access right away. This cannot be undone.
      </ConfirmDialog>
    </Section>
  );
}

function KeyForm({ onDone }: { onDone: () => void }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState("");
  // Lives only here: closing the dialog forgets it, and the API never returns it again.
  const [secret, setSecret] = useState<string | null>(null);
  const create = useAction(async () => setSecret((await api.apiKeys.create(slug, name.trim())).secret));

  if (secret)
    return (
      <div className="grid gap-5">
        <p role="alert" className="rounded-lg bg-sun-soft px-4 py-3 font-medium text-night">
          Copy this key now. After you close this window, nobody can see it again.
        </p>
        <CopyText value={secret} action="Copy key" />
        <p className="text-muted">Keep it like a password. If it leaks, revoke it and create a new one.</p>
        <button type="button" className="btn btn-primary justify-self-end" onClick={onDone}>
          I saved the key
        </button>
      </div>
    );
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        create.run();
      }}
    >
      <Field label="Name" hint="The program that will use it, such as Payroll sync.">
        {(p) => <input {...p} {...notBlank} className="input" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <FormError error={create.error} />
      <SubmitButton pending={create.pending} className="btn btn-primary justify-self-end">
        Create key
      </SubmitButton>
    </form>
  );
}
