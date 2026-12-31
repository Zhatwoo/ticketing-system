import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { PlanTable } from "./plan-table";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Compare the SISTEAM plans. You pay for agents only, and every company starts with a free 14-day trial.",
};

export default function Page() {
  return (
    <PublicShell>
      <h1 className="text-4xl sm:text-5xl">Pricing</h1>
      <p className="mt-5 max-w-prose text-lg text-muted">
        Try every Pro feature free for 14 days, then choose a plan. You pay for agents only. Employees and customers who send requests are always free, with no limit.
      </p>
      <Link href="/register" className="btn btn-primary mt-7">
        Start free trial
      </Link>

      <section aria-labelledby="compare" className="mt-14">
        <h2 id="compare" className="mb-6 text-2xl sm:text-3xl">
          Compare plans
        </h2>
        <PlanTable />
      </section>

      <section aria-labelledby="payment" className="mt-14">
        <h2 id="payment" className="text-2xl sm:text-3xl">
          How payment works
        </h2>
        <dl className="mt-6 max-w-3xl border-b border-line">
          {[
            ["Cards and Maya", "Your plan renews by itself every month."],
            ["GCash", "We send you a checkout link each month, and you pay through it."],
            ["If a payment fails", "You keep full access for 7 days while you pay. After that the company becomes read-only, and new tickets still arrive."],
          ].map(([term, text]) => (
            <div key={term} className="grid gap-1 border-t border-line py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="font-semibold">{term}</dt>
              <dd className="text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </PublicShell>
  );
}
