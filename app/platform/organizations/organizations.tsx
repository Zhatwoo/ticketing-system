"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/toast";
import { ConfirmDialog, EmptyState, Field, Loaded, PageHeader } from "@/components/ui";
import { api, type PlatformOrganization } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { planLabel } from "@/lib/rules";
import { SubscriptionBadge, subscriptionLabel } from "../subscription";

export function Organizations() {
  const params = useSearchParams();
  const organizations = useQuery("platform-organizations", api.platform.organizations);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState("");
  // Kept after closing, so the dialog's text does not change under it.
  const [chosen, setChosen] = useState<PlatformOrganization | null>(null);
  const [asking, setAsking] = useState(false);
  const suspending = chosen?.status !== "suspended";

  return (
    <>
      <PageHeader title="Companies" />
      <Loaded query={organizations}>
        {(list) => {
          const text = q.trim().toLowerCase();
          const shown = list.filter((o) => `${o.name} ${o.slug}`.toLowerCase().includes(text) && (!status || o.status === status));
          if (list.length === 0) return <EmptyState title="No companies yet">A company shows up here after its owner finishes the setup.</EmptyState>;
          return (
            <>
              <div className="mb-5 grid gap-3 sm:grid-cols-[2fr_1fr] lg:max-w-3xl">
                <Field label="Search">{(p) => <input {...p} type="search" value={q} onChange={(e) => setQ(e.target.value)} className="input" />}</Field>
                <Field label="Status">
                  {(p) => (
                    <select {...p} value={status} onChange={(e) => setStatus(e.target.value)} className="input">
                      <option value="">Any status</option>
                      {Object.entries(subscriptionLabel).map(([value, name]) => (
                        <option key={value} value={value}>
                          {name}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
              {shown.length === 0 ? (
                <EmptyState
                  title="No companies match"
                  action={
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => {
                        setQ("");
                        setStatus("");
                      }}
                    >
                      Clear filters
                    </button>
                  }
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">Company</th>
                        <th scope="col">Status</th>
                        <th scope="col">Plan</th>
                        <th scope="col">Agents</th>
                        <th scope="col">Tickets this month</th>
                        <th scope="col">Added</th>
                        <th scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((o) => (
                        <tr key={o.id}>
                          <td className="min-w-44 max-w-xs">
                            <span className="block font-medium break-words">{o.name}</span>
                            <span className="block text-sm break-all text-muted">{o.slug}</span>
                          </td>
                          <td>
                            <SubscriptionBadge status={o.status} />
                          </td>
                          <td>{planLabel[o.plan]}</td>
                          <td className="tabular-nums">{o.agents}</td>
                          <td className="tabular-nums">{o.ticketsThisMonth.toLocaleString("en")}</td>
                          <td className="whitespace-nowrap">{formatDate(o.createdAt)}</td>
                          <td className="text-right">
                            {o.status !== "cancelled" && (
                              <button
                                type="button"
                                aria-label={`${o.status === "suspended" ? "Reactivate" : "Suspend"} ${o.name}`}
                                onClick={() => {
                                  setChosen(o);
                                  setAsking(true);
                                }}
                                className="btn btn-quiet px-4"
                              >
                                {o.status === "suspended" ? "Reactivate" : "Suspend"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          );
        }}
      </Loaded>
      {chosen && (
        <ConfirmDialog
          open={asking}
          onClose={() => setAsking(false)}
          title={`${suspending ? "Suspend" : "Reactivate"} ${chosen.name}?`}
          confirm={suspending ? "Suspend company" : "Reactivate company"}
          danger={suspending}
          action={async () => {
            await api.platform.setSuspended(chosen.id, suspending);
            toast(suspending ? "Company suspended" : "Company reactivated");
          }}
        >
          {suspending
            ? "Their staff can still read everything but cannot reply or change anything. New tickets from customers and employees still arrive. You can reactivate the company at any time."
            : "Their staff can reply to tickets and change settings again."}
        </ConfirmDialog>
      )}
    </>
  );
}
