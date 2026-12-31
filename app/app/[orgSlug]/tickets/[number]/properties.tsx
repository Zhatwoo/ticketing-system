"use client";

import { useState, type ReactNode } from "react";
import { toast } from "@/components/toast";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { api, type Priority, type TicketChanges, type TicketDetail } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { priorities } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { CustomFieldInput, TagInput } from "../fields";
import type { Desk } from "../use-desk";

type FormProps = { slug: string; ticket: TicketDetail; desk: Desk };

/** Holds only what the person changed, so a reload in the background updates the rest and overwrites nothing. */
function ChangesForm({ slug, ticket, children }: { slug: string; ticket: TicketDetail; children: (changes: TicketChanges, set: (change: TicketChanges) => void) => ReactNode }) {
  const [changes, setChanges] = useState<TicketChanges>({});
  // The ticket as it was when saved: the changes stay visible until the new version arrives.
  const [savedOver, setSavedOver] = useState<TicketDetail | null>(null);
  if (savedOver && savedOver !== ticket) {
    setSavedOver(null);
    setChanges({});
  }
  const save = useAction(async () => {
    await api.tickets.update(slug, ticket.number, changes);
    setSavedOver(ticket);
    toast("Changes saved");
  });
  const dirty = Object.keys(changes).length > 0 && !savedOver;
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) save.run();
      }}
    >
      {/* No typing while it saves, so nothing is dropped when the new version arrives. */}
      <fieldset disabled={save.pending} className="grid min-w-0 gap-4">
        {children(changes, (change) => {
          setSavedOver(null);
          setChanges((c) => ({ ...c, ...change }));
        })}
      </fieldset>
      <FormError error={save.error} />
      {dirty && (
        <div className="flex flex-wrap gap-2">
          <SubmitButton pending={save.pending}>Save changes</SubmitButton>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              setChanges({});
              save.clearError();
            }}
          >
            Discard
          </button>
        </div>
      )}
    </form>
  );
}

export function OwnerForm({ slug, ticket, desk }: FormProps) {
  const { me } = useWorkspace();
  const current = ticket.assignee;
  // Someone who left the team can still be the assignee.
  const people = current && !desk.staff.some((m) => m.id === current.id) ? [current, ...desk.staff] : desk.staff;
  return (
    <ChangesForm slug={slug} ticket={ticket}>
      {(changes, set) => {
        const assigneeId = changes.assigneeId === undefined ? current?.id : changes.assigneeId;
        return (
          <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-1">
            <Field label="Priority">
              {(p) => (
                <select {...p} className="input" value={changes.priority ?? ticket.priority} onChange={(e) => set({ priority: e.target.value as Priority })}>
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
                <select {...p} className="input" value={assigneeId ?? ""} onChange={(e) => set({ assigneeId: e.target.value || null })}>
                  <option value="">Unassigned</option>
                  {people.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id === me.id ? `${m.name} (you)` : m.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {assigneeId !== me.id && (
              <button type="button" className="btn btn-quiet col-span-full px-3" onClick={() => set({ assigneeId: me.id })}>
                Assign to me
              </button>
            )}
          </div>
        );
      }}
    </ChangesForm>
  );
}

export function FilingForm({ slug, ticket, desk }: FormProps) {
  return (
    <ChangesForm slug={slug} ticket={ticket}>
      {(changes, set) => {
        const customFields = { ...ticket.customFields, ...changes.customFields };
        return (
          <>
            <Field label="Team">
              {(p) => (
                <select {...p} className="input" value={(changes.teamId === undefined ? ticket.teamId : changes.teamId) ?? ""} onChange={(e) => set({ teamId: e.target.value || null })}>
                  <option value="">No team</option>
                  {desk.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Category">
              {(p) => (
                <select {...p} className="input" value={(changes.categoryId === undefined ? ticket.categoryId : changes.categoryId) ?? ""} onChange={(e) => set({ categoryId: e.target.value || null })}>
                  <option value="">No category</option>
                  {desk.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <TagInput value={changes.tags ?? ticket.tags} tags={desk.tags} onChange={(tags) => set({ tags })} />
            {desk.customFields.map((f) => (
              <CustomFieldInput key={f.id} field={f} value={customFields[f.id] ?? ""} onChange={(value) => set({ customFields: { ...customFields, [f.id]: value } })} />
            ))}
          </>
        );
      }}
    </ChangesForm>
  );
}
