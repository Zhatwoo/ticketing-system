"use client";

import { useState } from "react";
import { toast } from "@/components/toast";
import { Check, Field, FormError, Loaded, PageHeader, PriorityLabel, Section, SubmitButton } from "@/components/ui";
import { PlanGate } from "@/components/workspace-shell";
import { api, type Priority, type SlaPolicy } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { priorities, priorityLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";

const kinds = [
  { id: "firstResponse", label: "First response" },
  { id: "resolution", label: "Resolution" },
] as const;

export function SlaSettings() {
  return (
    <>
      <PageHeader title="Deadlines (SLA)" description="How fast each ticket should get a first response and a resolution." />
      <PlanGate feature="sla" name="Deadlines">
        <Policy />
      </PlanGate>
    </>
  );
}

function Policy() {
  const { slug } = useWorkspace();
  const policy = useQuery(`sla:${slug}`, () => api.settings.sla(slug));
  return (
    <div className="grid gap-6">
      <Loaded query={policy}>{(data) => <PolicyForm policy={data} />}</Loaded>
      <Section title="When the clock runs">
        <ul className="grid max-w-prose list-disc gap-1.5 pl-5">
          <li>It runs while a ticket is New, Open or On hold, during your business hours only. Holidays do not count.</li>
          <li>It pauses while a ticket is Pending, because you are waiting for the requester.</li>
          <li>The first public reply stops the first response clock. Internal notes do not.</li>
          <li>Resolving the ticket stops the resolution clock.</li>
        </ul>
      </Section>
    </div>
  );
}

function PolicyForm({ policy }: { policy: SlaPolicy }) {
  const { slug } = useWorkspace();
  const [problems, setProblems] = useState<Partial<Record<Priority, string>>>({});
  const save = useAction(async (input: SlaPolicy) => {
    await api.settings.saveSla(slug, input);
    toast("Deadlines saved");
  });

  function submit(form: FormData) {
    const minutes = (priority: Priority, kind: string) => Number(form.get(`${priority}-${kind}-hours`)) * 60 + Number(form.get(`${priority}-${kind}-minutes`));
    const targets = { ...policy.targets };
    const found: typeof problems = {};
    for (const { id } of priorities) {
      targets[id] = { firstResponse: minutes(id, "firstResponse"), resolution: minutes(id, "resolution") };
      if (targets[id].firstResponse === 0) found[id] = "The first response needs at least 1 minute.";
      else if (targets[id].resolution < targets[id].firstResponse) found[id] = "The resolution cannot be shorter than the first response.";
    }
    setProblems(found);
    if (Object.keys(found).length === 0) save.run({ targets, warnAtPercent: Number(form.get("warnAtPercent")), escalateToAdmins: form.has("escalateToAdmins") });
  }

  return (
    <Section title="Targets" description="Count business time only. If you are open 9 hours a day, one business day is 9 hours.">
      <form
        className="grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
      >
        <div className="divide-y divide-line border-y border-line">
          {priorities.map(({ id }) => (
            <div key={id} role="group" aria-label={priorityLabel[id]} aria-describedby={problems[id] && `${id}-problem`} className="grid gap-x-6 gap-y-3 py-4 lg:grid-cols-[7rem_1fr_1fr] lg:items-end">
              <div className="font-medium lg:pb-2.5">
                <PriorityLabel priority={id} />
              </div>
              {kinds.map((kind) => (
                <div key={kind.id} className="grid gap-1.5">
                  <p>{kind.label}</p>
                  <div className="flex flex-wrap gap-3">
                    {(["hours", "minutes"] as const).map((unit) => (
                      <label key={unit} className="flex items-center gap-2 text-muted">
                        <input
                          type="number"
                          inputMode="numeric"
                          required
                          min={0}
                          max={unit === "hours" ? 9999 : 59}
                          name={`${id}-${kind.id}-${unit}`}
                          aria-label={`${priorityLabel[id]}, ${kind.label.toLowerCase()}, ${unit}`}
                          aria-invalid={problems[id] ? true : undefined}
                          className="input w-20"
                          defaultValue={unit === "hours" ? Math.floor(policy.targets[id][kind.id] / 60) : policy.targets[id][kind.id] % 60}
                        />
                        {unit === "hours" ? "hr" : "min"}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              {problems[id] && (
                <p id={`${id}-problem`} className="font-medium text-danger lg:col-span-2 lg:col-start-2">
                  {problems[id]}
                </p>
              )}
            </div>
          ))}
        </div>
        <Field label="Warn at percent of the target" hint="The ticket gets a warning when this much of its time is used.">
          {(p) => <input {...p} type="number" inputMode="numeric" required min={1} max={99} name="warnAtPercent" className="input max-w-24" defaultValue={policy.warnAtPercent} />}
        </Field>
        <Check name="escalateToAdmins" label="Escalate to admins" hint="Admins are told when a ticket passes its deadline." defaultChecked={policy.escalateToAdmins} />
        <FormError error={Object.keys(problems).length ? "Some targets need a change. See the message under each one." : save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save deadlines
        </SubmitButton>
      </form>
    </Section>
  );
}
