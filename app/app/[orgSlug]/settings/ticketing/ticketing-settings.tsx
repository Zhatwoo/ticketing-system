"use client";

import { Check, Field, Loaded, PageHeader } from "@/components/ui";
import { PlanGate } from "@/components/workspace-shell";
import { api, type CannedReply, type CustomField, type Priority, type TicketStatus } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { priorities, priorityLabel, statuses, statusLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { ListEditor, notBlank } from "../_components/list-editor";

const fieldTypes: Record<CustomField["type"], string> = { text: "Text", number: "Number", date: "Date", select: "List of options" };

const replyChanges = (r: CannedReply) =>
  [r.setStatus && `sets status to ${statusLabel[r.setStatus]}`, r.setPriority && `sets priority to ${priorityLabel[r.setPriority]}`].filter(Boolean).join(" and ");

export function TicketingSettings() {
  const { slug } = useWorkspace();
  const teams = useQuery(`teams:${slug}`, () => api.teams.list(slug));
  return (
    <>
      <PageHeader title="Ticketing" description="What people choose from when they send, sort and answer tickets." />
      <div className="grid gap-6">
        <Loaded query={teams}>
          {(allTeams) => (
            <ListEditor
              title="Categories"
              description="Requesters pick one when they send a ticket."
              noun="category"
              empty="Add the kinds of requests you receive, such as Devices or Refunds."
              removeNote="Nobody can choose it for a ticket anymore."
              source={api.categories}
              blank={{ name: "", teamId: null }}
              label={(c) => c.name}
              detail={(c) => {
                const team = allTeams.find((t) => t.id === c.teamId);
                return team ? `Goes to ${team.name}` : "No default team";
              }}
              fields={(draft, change) => (
                <>
                  <Field label="Name">{(p) => <input {...p} {...notBlank} className="input" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}</Field>
                  <Field label="Default team" hint="New tickets in this category go to this team.">
                    {(p) => (
                      <select {...p} className="input" value={draft.teamId ?? ""} onChange={(e) => change({ teamId: e.target.value || null })}>
                        <option value="">No team</option>
                        {allTeams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                </>
              )}
            />
          )}
        </Loaded>

        <ListEditor
          title="Tags"
          description="Staff add these to tickets to find them later."
          noun="tag"
          empty="Add short words that help you group tickets, such as refund or new hire."
          removeNote="Nobody can choose it for a ticket anymore."
          source={api.tags}
          blank={{ name: "" }}
          label={(t) => t.name}
          fields={(draft, change) => (
            <Field label="Name">{(p) => <input {...p} {...notBlank} className="input" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}</Field>
          )}
        />

        <ListEditor
          title="Canned replies"
          description="Ready answers for questions you get often. One that also changes the ticket is called a macro."
          noun="canned reply"
          empty="Save an answer you write often, so every agent can use it."
          removeNote="Replies already sent stay as they are."
          source={api.cannedReplies}
          blank={{ name: "", body: "", setStatus: null, setPriority: null }}
          label={(r) => r.name}
          detail={(r) => (
            <>
              <p className="line-clamp-2">{r.body}</p>
              {replyChanges(r) && <p className="font-medium text-ink">Macro: {replyChanges(r)}</p>}
            </>
          )}
          fields={(draft, change) => (
            <>
              <Field label="Name" hint="Only staff see this.">
                {(p) => <input {...p} {...notBlank} className="input" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}
              </Field>
              <Field label="Text">{(p) => <textarea {...p} required rows={5} className="input" value={draft.body} onChange={(e) => change({ body: e.target.value })} />}</Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Change status">
                  {(p) => (
                    <select {...p} className="input" value={draft.setStatus ?? ""} onChange={(e) => change({ setStatus: (e.target.value || null) as TicketStatus | null })}>
                      <option value="">Keep as it is</option>
                      {statuses
                        .filter((s) => s.id !== "new")
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                    </select>
                  )}
                </Field>
                <Field label="Change priority">
                  {(p) => (
                    <select {...p} className="input" value={draft.setPriority ?? ""} onChange={(e) => change({ setPriority: (e.target.value || null) as Priority | null })}>
                      <option value="">Keep as it is</option>
                      {priorities.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
            </>
          )}
        />

        <PlanGate feature="custom_fields" name="Custom fields">
          <ListEditor
            title="Custom fields"
            description="Extra questions on the ticket form, such as an order number."
            noun="custom field"
            empty="Add a field when you often have to ask for the same detail."
            removeNote="It leaves the ticket form."
            source={api.customFields}
            blank={{ label: "", type: "text", options: [], required: false }}
            label={(f) => f.label}
            detail={(f) => `${fieldTypes[f.type]}${f.options.length ? `: ${f.options.join(", ")}` : ""}. ${f.required ? "Required" : "Optional"}.`}
            fields={(draft, change) => (
              <>
                <Field label="Label">{(p) => <input {...p} {...notBlank} className="input" value={draft.label} onChange={(e) => change({ label: e.target.value })} />}</Field>
                <Field label="Type">
                  {(p) => (
                    <select
                      {...p}
                      className="input"
                      value={draft.type}
                      onChange={(e) => {
                        const type = e.target.value as CustomField["type"];
                        change({ type, options: type === "select" ? draft.options : [] });
                      }}
                    >
                      {Object.entries(fieldTypes).map(([type, label]) => (
                        <option key={type} value={type}>
                          {label}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                {draft.type === "select" && (
                  <Field label="Options" hint="Write each option on its own line.">
                    {(p) => (
                      <textarea
                        {...p}
                        rows={4}
                        className="input"
                        value={draft.options.join("\n")}
                        onChange={(e) => change({ options: e.target.value.split("\n") })}
                        onBlur={() => change({ options: [...new Set(draft.options.map((o) => o.trim()).filter(Boolean))] })}
                        ref={(el) => el?.setCustomValidity(draft.options.some((o) => o.trim()) ? "" : "Write at least one option.")}
                      />
                    )}
                  </Field>
                )}
                <Check label="Required" hint="A ticket cannot be sent without it." checked={draft.required} onChange={(e) => change({ required: e.target.checked })} />
              </>
            )}
          />
        </PlanGate>
      </div>
    </>
  );
}
