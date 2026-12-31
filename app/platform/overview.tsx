"use client";

import Link from "next/link";
import { Loaded, PageHeader, Section } from "@/components/ui";
import { api } from "@/lib/api";
import { formatPeso } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { planLabel } from "@/lib/rules";
import { SubscriptionBadge } from "./subscription";

export function Overview() {
  const summary = useQuery("platform-summary", api.platform.summary);
  const organizations = useQuery("platform-organizations", api.platform.organizations);
  return (
    <>
      <PageHeader title="Platform overview" />
      <div className="grid gap-4 sm:gap-6">
        <Loaded query={summary}>
          {(s) => (
            <dl className="grid gap-x-8 gap-y-5 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3 sm:p-6">
              {[
                ["Companies", s.organizations.toLocaleString("en")],
                ["Active subscriptions", s.activeSubscriptions.toLocaleString("en")],
                ["Monthly revenue", formatPeso(s.monthlyRevenue)],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt className="text-muted">{name}</dt>
                  <dd className="mt-1 text-3xl font-semibold break-words sm:text-4xl">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Loaded>
        <Section title="Companies that need attention" description="Payment failed, suspended or cancelled">
          <Loaded query={organizations}>
            {(list) => {
              const urgent = list.filter((o) => o.status === "past_due" || o.status === "suspended" || o.status === "cancelled");
              if (urgent.length === 0) return <p className="text-muted">Every company is in good standing.</p>;
              return (
                <ul className="divide-y divide-line">
                  {urgent.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
                      <Link href={`/platform/organizations?q=${encodeURIComponent(o.slug)}`} className="flex min-h-11 min-w-0 flex-1 items-center font-medium hover:underline">
                        <span className="min-w-0 break-words">{o.name}</span>
                      </Link>
                      <span className="text-muted">{planLabel[o.plan]}</span>
                      <SubscriptionBadge status={o.status} />
                    </li>
                  ))}
                </ul>
              );
            }}
          </Loaded>
        </Section>
      </div>
    </>
  );
}
