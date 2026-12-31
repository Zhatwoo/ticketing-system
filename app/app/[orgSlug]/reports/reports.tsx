"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DayCharts, RankedBars } from "@/components/charts";
import { toast } from "@/components/toast";
import { Field, FormError, Loaded, PageHeader, Section } from "@/components/ui";
import { PlanGate } from "@/components/workspace-shell";
import { api, type Report } from "@/lib/api";
import { formatMinutes } from "@/lib/format";
import { useNow, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";
import { toCsv } from "./csv";

const presets = [7, 30, 90];
const isDate = (value: string | null): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
const orNoData = (value: number | null, format: (n: number) => string) => (value === null ? "No data" : format(value));
const score = (n: number) => n.toFixed(1);

export function Reports() {
  const { org } = useWorkspace();
  return (
    <>
      {!org.features.includes("reports") && <PageHeader title="Reports" />}
      <PlanGate feature="reports" name="Reports">
        <ReportPage />
      </PlanGate>
    </>
  );
}

function ReportPage() {
  const { slug, org } = useWorkspace();
  const params = useSearchParams();
  const now = useNow();
  // Swedish dates are written YYYY-MM-DD. "Today" is the company's day, not the visitor's.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: org.timezone }).format(now * 1000);

  const from = params.get("from");
  const to = params.get("to");
  const custom = isDate(from) && isDate(to) && from <= to;
  const days = custom ? null : (presets.find((d) => String(d) === params.get("days")) ?? 30);
  const range = custom ? { from, to } : { from: addDays(today, 1 - days!), to: today };

  const report = useQuery(`report:${slug}:${range.from}:${range.to}`, () => api.reports.summary(slug, range.from, range.to));

  function download() {
    if (!report.data) return;
    // The byte order mark tells Excel that the file is UTF-8, so names like Peña stay intact.
    const url = URL.createObjectURL(new Blob(["\ufeff", toCsv(csvRows(report.data, range))], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-report-${range.from}-to-${range.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast("CSV downloaded");
  }

  return (
    <>
      <PageHeader
        title="Reports"
        actions={
          <button type="button" onClick={download} disabled={!report.data} className="btn btn-primary disabled:opacity-60">
            Download CSV
          </button>
        }
      />
      <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
        <nav aria-label="Date range" className="flex flex-wrap gap-2">
          {presets.map((d) => (
            <Link
              key={d}
              href={`/app/${slug}/reports?days=${d}`}
              scroll={false}
              aria-current={d === days ? "true" : undefined}
              className={`btn px-4 ${d === days ? "bg-teal text-white" : "btn-quiet"}`}
            >
              {d} days
            </Link>
          ))}
        </nav>
        <CustomRange key={`${range.from}:${range.to}`} {...range} today={today} />
      </div>
      <Loaded query={{ ...report, data: report.data ?? report.previous }}>
        {(data) => (
          <div aria-busy={report.loading} className={`grid gap-4 *:min-w-0 sm:gap-6 ${report.loading ? "opacity-60" : ""}`}>
            <Summary report={data} />
            <Section title="Tickets created and resolved">
              <DayCharts
                label="Tickets created and resolved"
                dates={data.perDay.map((d) => d.date)}
                series={[
                  { name: "Created", values: data.perDay.map((d) => d.created) },
                  { name: "Resolved", values: data.perDay.map((d) => d.resolved) },
                ]}
              />
            </Section>
            <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[1fr_1.6fr]">
              <Section title="Tickets by category">
                {data.byCategory.length ? <RankedBars rows={data.byCategory} /> : <p className="text-muted">No tickets were created in this period.</p>}
              </Section>
              <Agents agents={data.agents} />
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}

function CustomRange({ from, to, today }: { from: string; to: string; today: string }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const next = { from: String(form.get("from")), to: String(form.get("to")) };
    if (next.from > next.to) return setError("The start date must be on or before the end date.");
    setError(null);
    router.push(`/app/${slug}/reports?${new URLSearchParams(next)}`, { scroll: false });
  }
  return (
    <form onSubmit={submit} className="grid gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From">{(p) => <input {...p} type="date" name="from" required max={today} defaultValue={from} className="input" />}</Field>
        <Field label="To">{(p) => <input {...p} type="date" name="to" required max={today} defaultValue={to} className="input" />}</Field>
        <button type="submit" className="btn btn-quiet">
          Show dates
        </button>
      </div>
      <FormError error={error} />
    </form>
  );
}

function Summary({ report }: { report: Report }) {
  const { csat } = report;
  const stats = [
    { name: "Created", value: String(report.created) },
    { name: "Resolved", value: String(report.resolved) },
    { name: "First response", value: orNoData(report.firstResponseMinutes, formatMinutes), note: "Median, business hours" },
    { name: "Resolution", value: orNoData(report.resolutionMinutes, formatMinutes), note: "Median, business hours" },
    { name: "Resolved on time", value: orNoData(report.slaCompliance, (n) => `${n}%`), note: "SLA compliance" },
    { name: "Customer rating", value: orNoData(csat.average, (n) => `${score(n)} of 5`), note: `${csat.responses} ${csat.responses === 1 ? "rating" : "ratings"}` },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-6 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3 sm:p-6 xl:grid-cols-6">
      {stats.map((s) => (
        <div key={s.name} className="min-w-0">
          <dt className="text-muted">{s.name}</dt>
          <dd className="mt-1 text-xl font-semibold sm:text-2xl">{s.value}</dd>
          {s.note && <dd className="mt-0.5 text-sm text-muted">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

function Agents({ agents }: { agents: Report["agents"] }) {
  return (
    <Section title="Agents" description="Tickets resolved in this period">
      {agents.length ? (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Agent</th>
                <th scope="col">Resolved</th>
                <th scope="col">First response</th>
                <th scope="col">Rating</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id}>
                  <td className="min-w-32 font-medium break-words">{a.name}</td>
                  <td className="tabular-nums">{a.resolved}</td>
                  <td className="whitespace-nowrap">{orNoData(a.firstResponseMinutes, formatMinutes)}</td>
                  <td className="whitespace-nowrap">{orNoData(a.csat, (n) => `${score(n)} of 5`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-muted">No data</p>
      )}
    </Section>
  );
}

const csvRows = (r: Report, range: { from: string; to: string }) => [
  ["From", range.from],
  ["To", range.to],
  ["Created", r.created],
  ["Resolved", r.resolved],
  ["Median first response (business minutes)", r.firstResponseMinutes],
  ["Median resolution (business minutes)", r.resolutionMinutes],
  ["SLA compliance (percent)", r.slaCompliance],
  ["Average rating (1 to 5)", r.csat.average],
  ["Number of ratings", r.csat.responses],
  [],
  ["Date", "Created", "Resolved"],
  ...r.perDay.map((d) => [d.date, d.created, d.resolved]),
  [],
  ["Category", "Tickets"],
  ...r.byCategory.map((c) => [c.name, c.count]),
  [],
  ["Agent", "Resolved", "Median first response (business minutes)", "Average rating (1 to 5)"],
  ...r.agents.map((a) => [a.name, a.resolved, a.firstResponseMinutes, a.csat]),
];
