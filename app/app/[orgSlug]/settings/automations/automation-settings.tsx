"use client";

import type { ReactNode } from "react";
import { toast } from "@/components/toast";
import { Field, FormError, Icon, Loaded, PageHeader, Section, SubmitButton } from "@/components/ui";
import { PlanGate } from "@/components/workspace-shell";
import { api, type AutomationRule, type AutomationSettings, type RuleActionType, type RuleField } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { isStaff, priorities } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { ActiveSwitch, ListEditor, notBlank } from "../_components/list-editor";

export function AutomationSettingsPage() {
  return (
    <>
      <PageHeader title="Automations" description="Let SISTEAM sort, assign and close tickets for you." />
      <PlanGate feature="automation" name="Automation">
        <Automations />
      </PlanGate>
    </>
  );
}

type Option = { id: string; label: string };
type Choices = {
  fields: Record<RuleField, { label: string; options?: Option[] }>;
  actions: Record<RuleActionType, { label: string; options: Option[] }>;
};

function Automations() {
  const { slug } = useWorkspace();
  const settings = useQuery(`automation:${slug}`, () => api.settings.automation(slug));
  const choices = useQuery(`rule-choices:${slug}`, async (): Promise<Choices> => {
    const [categories, teams, members, tags] = await Promise.all([api.categories.list(slug), api.teams.list(slug), api.members.list(slug), api.tags.list(slug)]);
    const named = (items: { id: string; name: string }[]) => items.map((i) => ({ id: i.id, label: i.name }));
    return {
      fields: {
        category: { label: "Category", options: named(categories) },
        priority: { label: "Priority", options: priorities },
        channel: {
          label: "Channel",
          options: [
            { id: "portal", label: "Portal" },
            { id: "email", label: "Email" },
            { id: "agent", label: "Created by an agent" },
          ],
        },
        subject: { label: "Subject" },
        requester_email: { label: "Requester email" },
      },
      actions: {
        set_category: { label: "Set category to", options: named(categories) },
        set_priority: { label: "Set priority to", options: priorities },
        set_team: { label: "Set team to", options: named(teams) },
        set_assignee: { label: "Assign to", options: named(members.filter((m) => m.isActive && isStaff(m.role))) },
        // Tickets carry the tag's name, not its id.
        add_tag: { label: "Add tag", options: tags.map((t) => ({ id: t.name, label: t.name })) },
      },
    };
  });

  return (
    <div className="grid gap-6">
      <Loaded query={settings}>{(data) => <SettingsForm settings={data} />}</Loaded>
      <Loaded query={choices}>{(data) => <Rules choices={data} />}</Loaded>
    </div>
  );
}

const assignments: { id: AutomationSettings["assignment"]; label: string; hint: string }[] = [
  { id: "off", label: "Off", hint: "New tickets wait until someone assigns them." },
  { id: "round_robin", label: "Round robin", hint: "Each new ticket goes to the next agent in turn." },
  { id: "load_based", label: "By workload", hint: "Each new ticket goes to the agent with the fewest open tickets." },
];

function SettingsForm({ settings }: { settings: AutomationSettings }) {
  const { slug } = useWorkspace();
  const save = useAction(async (form: FormData) => {
    await api.settings.saveAutomation(slug, { assignment: form.get("assignment") as AutomationSettings["assignment"], autoCloseDays: Number(form.get("autoCloseDays")) });
    toast("Assignment and closing saved");
  });
  return (
    <Section title="Assignment and closing">
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.run(new FormData(e.currentTarget));
        }}
      >
        <fieldset>
          <legend className="font-medium">Automatic assignment</legend>
          {assignments.map((a) => (
            <label key={a.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
              <input type="radio" name="assignment" value={a.id} defaultChecked={settings.assignment === a.id} className="mt-0.5 size-5 shrink-0" />
              <span>
                {a.label}
                <span className="block text-sm text-muted">{a.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Field label="Close resolved tickets after how many days?" hint="Counted from the moment a ticket is resolved, if nobody replies.">
          {(p) => <input {...p} type="number" inputMode="numeric" required min={1} max={365} name="autoCloseDays" className="input max-w-24" defaultValue={settings.autoCloseDays} />}
        </Field>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save assignment and closing
        </SubmitButton>
      </form>
    </Section>
  );
}

function sentence(rule: AutomationRule, { fields, actions }: Choices) {
  const nameOf = (options: Option[] | undefined, value: string) => (options ? (options.find((o) => o.id === value)?.label ?? "something that no longer exists") : `"${value}"`);
  const when = rule.conditions.map((c) => `${fields[c.field].label.toLowerCase()} ${c.operator} ${nameOf(fields[c.field].options, c.value)}`);
  const then = rule.actions.map((a) => `${actions[a.type].label.toLowerCase()} ${nameOf(actions[a.type].options, a.value)}`);
  return `When ${when.join(" and ")}, ${then.join(" and ")}.`;
}

function Rules({ choices }: { choices: Choices }) {
  const { slug } = useWorkspace();
  return (
    <ListEditor
      title="Rules"
      description="Each rule checks a new ticket and changes it when every condition is true."
      noun="rule"
      empty="Add one to send tickets to the right team without sorting them by hand."
      removeNote="New tickets are no longer checked by it. Tickets it already changed stay as they are."
      source={api.automationRules}
      blank={{ name: "", isActive: true, conditions: [{ field: "subject", operator: "contains", value: "" }], actions: [{ type: "set_team", value: "" }] }}
      label={(r) => r.name}
      detail={(r) => sentence(r, choices)}
      controls={(r) => (
        <ActiveSwitch
          name={r.name}
          isActive={r.isActive}
          save={async (isActive) => {
            await api.automationRules.update(slug, r.id, { isActive });
            toast(isActive ? "Rule turned on" : "Rule turned off");
          }}
        />
      )}
      fields={(draft, change) => (
        <>
          <Field label="Name">{(p) => <input {...p} {...notBlank} className="input" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}</Field>
          <Lines
            legend="When all of these are true"
            noun="condition"
            lines={draft.conditions}
            blank={{ field: "subject", operator: "contains", value: "" }}
            onChange={(conditions) => change({ conditions })}
          >
            {(c, set, n) => {
              const { options } = choices.fields[c.field];
              return (
                <>
                  <select
                    aria-label={`Condition ${n}, field`}
                    className="input"
                    value={c.field}
                    onChange={(e) => {
                      const field = e.target.value as RuleField;
                      set({ field, operator: choices.fields[field].options ? "is" : "contains", value: "" });
                    }}
                  >
                    {Object.entries(choices.fields).map(([id, f]) => (
                      <option key={id} value={id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <select aria-label={`Condition ${n}, comparison`} className="input" value={c.operator} onChange={(e) => set({ ...c, operator: e.target.value as "is" | "contains" })}>
                    <option value="is">is</option>
                    {!options && <option value="contains">contains</option>}
                  </select>
                  {options ? (
                    <Choice label={`Condition ${n}, value`} options={options} value={c.value} onChange={(value) => set({ ...c, value })} />
                  ) : (
                    <input {...notBlank} aria-label={`Condition ${n}, value`} className="input" value={c.value} onChange={(e) => set({ ...c, value: e.target.value })} />
                  )}
                </>
              );
            }}
          </Lines>
          <Lines legend="Do this" noun="action" lines={draft.actions} blank={{ type: "set_team", value: "" }} onChange={(actions) => change({ actions })}>
            {(a, set, n) => (
              <>
                <select aria-label={`Action ${n}, what to do`} className="input" value={a.type} onChange={(e) => set({ type: e.target.value as RuleActionType, value: "" })}>
                  {Object.entries(choices.actions).map(([id, action]) => (
                    <option key={id} value={id}>
                      {action.label}
                    </option>
                  ))}
                </select>
                <Choice label={`Action ${n}, value`} options={choices.actions[a.type].options} value={a.value} onChange={(value) => set({ ...a, value })} />
              </>
            )}
          </Lines>
        </>
      )}
    />
  );
}

/** The value of something deleted is not in the list, so "Choose" shows and the form asks for a new one. */
function Choice({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (value: string) => void }) {
  return (
    <select aria-label={label} required className="input" value={options.some((o) => o.id === value) ? value : ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">{options.length ? "Choose" : "Nothing to choose yet"}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Lines<Line>({ legend, noun, lines, blank, onChange, children }: { legend: string; noun: string; lines: Line[]; blank: NoInfer<Line>; onChange: (lines: Line[]) => void; children: (line: Line, set: (line: Line) => void, number: number) => ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-1.5 font-medium">{legend}</legend>
      {lines.map((line, i) => (
        <div key={i} className="flex items-start gap-1 rounded-lg bg-mist p-3">
          <div className="grid min-w-0 flex-1 gap-2">{children(line, (next) => onChange(lines.with(i, next)), i + 1)}</div>
          {lines.length > 1 && (
            <button type="button" aria-label={`Remove ${noun} ${i + 1}`} className="icon-btn" onClick={() => onChange(lines.toSpliced(i, 1))}>
              <Icon name="close" />
            </button>
          )}
        </div>
      ))}
      <button type="button" className="btn btn-quiet justify-self-start" onClick={() => onChange([...lines, blank])}>
        Add {noun}
      </button>
    </fieldset>
  );
}
