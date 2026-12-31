"use client";

import type { FormEvent } from "react";
import { toast } from "@/components/toast";
import { Check, Field, FormError, Loaded, PageHeader, Section, SubmitButton } from "@/components/ui";
import { api, type Feature, type Plan } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { toCentavos, toPesos } from "./pesos";

const features: { id: Feature; label: string }[] = [
  { id: "sla", label: "Deadlines (SLA)" },
  { id: "automation", label: "Automation" },
  { id: "reports", label: "Reports" },
  { id: "custom_fields", label: "Custom fields" },
  { id: "api", label: "API keys" },
  { id: "webhooks", label: "Webhooks" },
  { id: "custom_domain", label: "Custom domain" },
  { id: "audit_log", label: "Audit log" },
];

export function Plans() {
  const plans = useQuery("plans", api.plans.list);
  return (
    <>
      <PageHeader title="Plans" description="Limits and features change for every company on the plan as soon as you save." />
      <Loaded query={plans}>
        {(list) => (
          <div className="grid items-start gap-4 sm:gap-6 xl:grid-cols-2">
            {list.map((plan) => (
              <PlanForm key={plan.id} plan={plan} />
            ))}
          </div>
        )}
      </Loaded>
    </>
  );
}

function PlanForm({ plan }: { plan: Plan }) {
  const save = useAction((input: Pick<Plan, "monthlyPrice" | "agentLimit" | "features">) => api.platform.updatePlan(plan.id, input));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const limit = String(form.get("agentLimit"));
    const chosen = form.getAll("features");
    const worked = await save.run({
      monthlyPrice: toCentavos(String(form.get("price"))),
      agentLimit: limit ? Number(limit) : null,
      features: features.map((f) => f.id).filter((id) => chosen.includes(id)),
    });
    if (worked) toast(`${plan.name} plan saved`);
  }

  return (
    <Section title={plan.name} description={plan.description}>
      <form onSubmit={submit} className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Monthly price in pesos" hint="Empty means not set. 0 means free.">
            {(p) => (
              <input {...p} name="price" inputMode="decimal" pattern="[0-9][0-9,]*([.][0-9]{1,2})?" title="A number like 999 or 1,499.50" maxLength={12} defaultValue={toPesos(plan.monthlyPrice)} className="input" />
            )}
          </Field>
          <Field label="Agent limit" hint="Empty means no limit.">
            {(p) => <input {...p} name="agentLimit" type="number" min={1} step={1} defaultValue={plan.agentLimit ?? ""} className="input" />}
          </Field>
        </div>
        <fieldset>
          <legend className="font-medium">Features</legend>
          <div className="mt-1 grid sm:grid-cols-2 sm:gap-x-4">
            {features.map((f) => (
              <Check key={f.id} name="features" value={f.id} label={f.label} defaultChecked={plan.features.includes(f.id)} />
            ))}
          </div>
        </fieldset>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save plan
        </SubmitButton>
      </form>
    </Section>
  );
}
