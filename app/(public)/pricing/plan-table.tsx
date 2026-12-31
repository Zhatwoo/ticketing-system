"use client";

import type { ReactNode } from "react";
import { EmptyState, Icon, Loaded } from "@/components/ui";
import { api, isMock, type Feature, type Plan } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useQuery } from "@/lib/hooks";

const inEveryPlan = ["Tickets and email", "Customer portal", "Knowledge base"];
const extras: [Feature, string][] = [
  ["sla", "Reply and resolution deadlines"],
  ["automation", "Automation"],
  ["reports", "Reports"],
  ["custom_fields", "Custom fields"],
  ["api", "API access"],
  ["webhooks", "Webhooks"],
  ["custom_domain", "Custom domain"],
  ["audit_log", "Audit log"],
];

const Included = ({ yes }: { yes: boolean }) =>
  yes ? (
    <>
      <Icon name="check" className="size-5 text-teal" />
      <span className="sr-only">Included</span>
    </>
  ) : (
    <span className="text-muted">No</span>
  );

export function PlanTable() {
  const query = useQuery("plans", api.plans.list);
  return (
    <Loaded query={query}>
      {(all) => {
        const trial = all.find((p) => p.id === "trial");
        const plans = all.filter((p) => p.id !== "trial");
        if (plans.length === 0) return <EmptyState title="No plans to show yet">You can still start a free trial.</EmptyState>;

        const row = (label: string, cell: (plan: Plan) => ReactNode) => (
          <tr key={label} className="border-t border-line">
            <th scope="row" className="py-3 pr-2 font-medium sm:px-6">
              {label}
            </th>
            {plans.map((p) => (
              <td key={p.id} className="px-1 py-3 align-top sm:px-6">
                {cell(p)}
              </td>
            ))}
          </tr>
        );
        return (
          <>
            {isMock && <p className="mb-4 rounded-lg bg-sun-soft px-4 py-3 text-night">These prices are samples. The real prices are not set yet.</p>}
            <div className="overflow-x-auto rounded-xl border border-line bg-surface px-2 sm:px-0">
              <table className="w-full table-fixed text-left text-sm sm:text-base">
                <caption className="sr-only">Price, agents and features of each plan</caption>
                <thead>
                  <tr>
                    <td className="w-[31%]" />
                    {plans.map((p) => (
                      <th key={p.id} scope="col" className="px-1 py-5 align-top font-normal sm:px-6">
                        <span className="block font-semibold sm:text-2xl sm:tracking-tight">{p.name}</span>
                        <span className="mt-1 block font-medium sm:text-lg">{formatPrice(p)}</span>
                        <span className="mt-2 hidden text-muted md:block">{p.description}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {row("Agents", (p) => (p.agentLimit === null ? "No limit" : `Up to ${p.agentLimit}`))}
                  {row("Employees and customers", () => "Free, no limit")}
                  {inEveryPlan.map((name) => row(name, () => <Included yes />))}
                  {extras.map(([feature, name]) => row(name, (p) => <Included yes={p.features.includes(feature)} />))}
                </tbody>
              </table>
            </div>
            {trial && (
              <p className="mt-4 text-muted">
                The 14-day trial includes {trial.agentLimit === null ? "any number of agents" : `up to ${trial.agentLimit} agents`} and every Pro feature.
              </p>
            )}
          </>
        );
      }}
    </Loaded>
  );
}
