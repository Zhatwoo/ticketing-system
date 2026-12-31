"use client";

import { useState } from "react";
import { Badge, EmptyState, Field, Loaded, PageHeader } from "@/components/ui";
import { api, type Invoice, type PaymentMethod } from "@/lib/api";
import { formatDate, formatPeso } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { planLabel } from "@/lib/rules";

const statuses: Record<Invoice["status"], { label: string; color: string }> = {
  paid: { label: "Paid", color: "bg-teal-soft text-teal-deep" },
  failed: { label: "Failed", color: "bg-danger-soft text-danger" },
  open: { label: "Open", color: "bg-sun-soft text-night" },
};
const methods: Record<PaymentMethod, string> = { card: "Card", maya: "Maya", gcash: "GCash" };

export function Invoices() {
  const invoices = useQuery("platform-invoices", api.platform.invoices);
  const [status, setStatus] = useState("");
  return (
    <>
      <PageHeader title="Invoices" />
      <Loaded query={invoices}>
        {(list) => {
          if (list.length === 0) return <EmptyState title="No invoices yet">An invoice shows up here when a company pays for a plan.</EmptyState>;
          const shown = list.filter((i) => !status || i.status === status);
          return (
            <>
              <div className="mb-5 max-w-60">
                <Field label="Status">
                  {(p) => (
                    <select {...p} value={status} onChange={(e) => setStatus(e.target.value)} className="input">
                      <option value="">All invoices</option>
                      {Object.entries(statuses).map(([value, s]) => (
                        <option key={value} value={value}>
                          {s.label} ({list.filter((i) => i.status === value).length})
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
              {shown.length === 0 ? (
                <EmptyState title="No invoices with this status">Choose another status to see the rest.</EmptyState>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">Company</th>
                        <th scope="col">Status</th>
                        <th scope="col">Amount</th>
                        <th scope="col">Plan</th>
                        <th scope="col">Paid with</th>
                        <th scope="col">Date</th>
                        <th scope="col">Invoice</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((i) => (
                        <tr key={i.id}>
                          <td className="min-w-40 max-w-xs font-medium break-words">{i.organizationName}</td>
                          <td>
                            <Badge className={statuses[i.status].color}>{statuses[i.status].label}</Badge>
                          </td>
                          <td className="whitespace-nowrap tabular-nums">{formatPeso(i.amount)}</td>
                          <td>{planLabel[i.plan]}</td>
                          <td>{methods[i.method]}</td>
                          <td className="whitespace-nowrap">{formatDate(i.createdAt)}</td>
                          <td className="whitespace-nowrap">
                            {i.receiptUrl ? (
                              <a href={i.receiptUrl} className="text-link inline-flex min-h-11 items-center">
                                Receipt {i.id}
                              </a>
                            ) : (
                              i.id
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
    </>
  );
}
