"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/toast";
import { Badge, ConfirmDialog, EmptyState, FormError, Loaded, PageHeader, Section, SubmitButton } from "@/components/ui";
import { api, ApiError, type Billing, type Invoice, type PaymentMethod, type Plan, type PlanId, type SubscriptionStatus } from "@/lib/api";
import { formatDate, formatPeso, formatPrice } from "@/lib/format";
import { useAction, useNow, useQuery } from "@/lib/hooks";
import { planLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";

export function BillingSettings() {
  const { org } = useWorkspace();
  return (
    <>
      <PageHeader title="Billing" description="Your plan, how you pay, and your invoices." />
      {org.role === "owner" ? <OwnerBilling /> : <EmptyState title="Billing is for the owner">Ask the owner of {org.name} to change the plan or payment.</EmptyState>}
    </>
  );
}

function OwnerBilling() {
  const { slug } = useWorkspace();
  const returned = useSearchParams().get("checkout") === "done";
  const query = useQuery(`billing:${slug}`, async () => {
    const [billing, plans] = await Promise.all([api.billing.get(slug), api.plans.list()]);
    return { billing, plans: plans.filter((p) => p.id !== "trial") };
  });
  return (
    <Loaded query={query}>
      {({ billing, plans }) => (
        <div className="grid gap-6">
          {returned && (
            <div role="status" className="rounded-xl bg-sun-soft p-4 text-night sm:px-6">
              <p className="font-semibold">We are confirming your payment</p>
              <p>The plan below changes once the payment is confirmed. You can leave this page.</p>
            </div>
          )}
          <CurrentPlan billing={billing} />
          <ChoosePlan billing={billing} plans={plans} />
          <Invoices invoices={billing.invoices} />
          {billing.status !== "trialing" && billing.status !== "cancelled" && <CancelSubscription />}
        </div>
      )}
    </Loaded>
  );
}

const statusBadge: Record<SubscriptionStatus, { label: string; className?: string; ends: string }> = {
  trialing: { label: "Trial", ends: "Trial ends" },
  active: { label: "Active", ends: "Paid until" },
  past_due: { label: "Payment missed", className: "bg-danger-soft text-danger", ends: "Pay before" },
  suspended: { label: "Suspended", className: "bg-danger-soft text-danger", ends: "Suspended since" },
  cancelled: { label: "Cancelled", className: "bg-line text-ink", ends: "Data is deleted on" },
};

function CurrentPlan({ billing: { plan, status, endsAt, usage, paymentMethod } }: { billing: Billing }) {
  const now = useNow();
  const days = endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 86_400));
  const badge = statusBadge[status];
  const facts = [
    ...(endsAt === null ? [] : [{ name: badge.ends, value: `${formatDate(endsAt)}${status === "suspended" ? "" : ` (${days} ${days === 1 ? "day" : "days"} left)`}` }]),
    { name: "Agents", value: `${usage.agents} of ${usage.agentLimit ?? "unlimited"}` },
    { name: "Tickets this month", value: usage.ticketsThisMonth.toLocaleString("en") },
    { name: "Payment method", value: paymentMethod?.label ?? "None yet" },
  ];
  return (
    <Section title={`Current plan: ${planLabel[plan]}`} actions={<Badge className={badge.className}>{badge.label}</Badge>}>
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {facts.map((f) => (
          <div key={f.name}>
            <dt className="text-sm text-muted">{f.name}</dt>
            <dd className="font-medium">{f.value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

const methods: { id: PaymentMethod; label: string; hint: string }[] = [
  { id: "card", label: "Card", hint: "Renews by itself each month." },
  { id: "maya", label: "Maya", hint: "Renews by itself each month." },
  { id: "gcash", label: "GCash", hint: "We send you a payment link each month." },
];

function ChoosePlan({ billing, plans }: { billing: Billing; plans: Plan[] }) {
  const { slug } = useWorkspace();
  const { agents } = billing.usage;
  const [planId, setPlanId] = useState<PlanId | null>(billing.status === "active" ? null : billing.plan);
  const [notConnected, setNotConnected] = useState(false);
  const subscribe = useAction(async (method: PaymentMethod) => {
    setNotConnected(false);
    const { checkoutUrl } = await api.billing.subscribe(slug, { plan: planId!, method });
    if (checkoutUrl === null) return setNotConnected(true);
    if (!checkoutUrl.startsWith("https://")) throw new ApiError(0, "bad_checkout", "The payment page could not be opened. Please try again.");
    window.location.assign(checkoutUrl);
  });

  function blocked(plan: Plan) {
    if (billing.status === "active" && billing.plan === plan.id) return "This is your plan now.";
    if (plan.monthlyPrice === null) return "This plan cannot be bought yet.";
    if (plan.agentLimit !== null && agents > plan.agentLimit)
      return `You have ${agents} active agents and this plan has ${plan.agentLimit} seats. Deactivate ${agents - plan.agentLimit} on the Members page first.`;
    return null;
  }

  return (
    <Section title="Choose a plan" description="Customers and employees are free on every plan.">
      <form
        className="grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          subscribe.run(new FormData(e.currentTarget).get("method") as PaymentMethod);
        }}
      >
        <fieldset>
          <legend className="font-medium">Plan</legend>
          <div className="mt-1.5 divide-y divide-line border-y border-line">
            {plans.map((plan) => {
              const reason = blocked(plan);
              return (
                <label key={plan.id} className={`flex items-start gap-3 px-1 py-3 ${reason ? "" : "cursor-pointer has-checked:bg-teal-soft"}`}>
                  <input
                    type="radio"
                    name="plan"
                    required
                    disabled={reason !== null}
                    checked={planId === plan.id && reason === null}
                    onChange={() => setPlanId(plan.id)}
                    className="mt-0.5 size-5 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap justify-between gap-x-4">
                      <span className="font-semibold">{plan.name}</span>
                      <span className="font-medium">{formatPrice(plan)}</span>
                    </span>
                    <span className="block text-muted">
                      {plan.agentLimit === null ? "Unlimited agents" : `Up to ${plan.agentLimit} agents`}. {plan.description}.
                    </span>
                    {reason && <span className="block font-medium">{reason}</span>}
                  </span>
                </label>
              );
            })}
          </div>
          <Link href={`/app/${slug}/settings/members`} className="text-link mt-1 inline-flex min-h-11 items-center">
            Manage agents in Members
          </Link>
        </fieldset>

        <fieldset>
          <legend className="font-medium">Payment method</legend>
          <div className="grid gap-x-6 sm:grid-cols-3">
            {methods.map((m) => (
              <label key={m.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
                <input type="radio" name="method" value={m.id} required defaultChecked={m.id === (billing.paymentMethod?.type ?? "card")} className="mt-0.5 size-5 shrink-0" />
                <span>
                  {m.label}
                  <span className="block text-sm text-muted">{m.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <FormError error={subscribe.error} />
        <div role="status">
          {notConnected && (
            <p className="rounded-lg bg-sun-soft px-4 py-3 font-medium text-night">Checkout opens here once payments are connected. Nothing was charged, and your plan is the same.</p>
          )}
        </div>
        <SubmitButton pending={subscribe.pending} className="btn btn-primary justify-self-start">
          Continue to payment
        </SubmitButton>
      </form>
    </Section>
  );
}

const invoiceStatus: Record<Invoice["status"], { label: string; className?: string }> = {
  paid: { label: "Paid" },
  failed: { label: "Failed", className: "bg-danger-soft text-danger" },
  open: { label: "Waiting for payment", className: "bg-sun-soft text-night" },
};

function Invoices({ invoices }: { invoices: Invoice[] }) {
  return (
    <Section title="Invoices">
      {invoices.length === 0 ? (
        <EmptyState title="No invoices yet">Your first one appears here after you choose a plan.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Date</th>
                <th scope="col">Plan</th>
                <th scope="col">Amount</th>
                <th scope="col">Paid with</th>
                <th scope="col">Status</th>
                <th scope="col">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id} className="whitespace-nowrap">
                  <td className="font-medium">{i.id}</td>
                  <td>{formatDate(i.createdAt)}</td>
                  <td>{planLabel[i.plan]}</td>
                  <td>{formatPeso(i.amount)}</td>
                  <td>{methods.find((m) => m.id === i.method)?.label}</td>
                  <td>
                    <Badge className={invoiceStatus[i.status].className}>{invoiceStatus[i.status].label}</Badge>
                  </td>
                  <td>
                    {i.receiptUrl ? (
                      <a href={i.receiptUrl} aria-label={`View receipt for ${i.id}`} className="text-link inline-flex min-h-11 items-center">
                        View receipt
                      </a>
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function CancelSubscription() {
  const { slug, org } = useWorkspace();
  const [open, setOpen] = useState(false);
  return (
    <Section title="Cancel subscription" description="Your data is kept for 30 days, then deleted. Choose a plan before that to keep it.">
      <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
        Cancel subscription
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Cancel the subscription of ${org.name}?`}
        confirm="Cancel subscription"
        danger
        action={async () => {
          await api.billing.cancel(slug);
          toast("Subscription cancelled");
        }}
      >
        All tickets, contacts and articles are deleted after 30 days. Until then you can choose a plan again and keep everything.
      </ConfirmDialog>
    </Section>
  );
}
