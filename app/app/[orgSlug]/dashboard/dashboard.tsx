"use client";

import Link from "next/link";
import { DayCharts, PartsBar } from "@/components/charts";
import { NextDeadline } from "@/components/ticket";
import { EmptyState, Loaded, PageHeader, PriorityLabel, Section, Skeleton, StatusBadge } from "@/components/ui";
import { api, type Dashboard as DashboardData } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { isAdmin } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";

export function Dashboard() {
  const { slug, org } = useWorkspace();
  const dashboard = useQuery(`dashboard:${slug}`, () => api.reports.dashboard(slug));
  // The dashboard only looks back 14 days, so a quiet company is checked for older tickets.
  const quiet = dashboard.data?.open === 0 && dashboard.data.perDay.every((d) => d.count === 0);
  const older = useQuery(quiet ? `any-ticket:${slug}` : null, () => api.tickets.list(slug));

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <Link href={`/app/${slug}/tickets/new`} className="btn btn-primary">
            Create ticket
          </Link>
        }
      />
      <Loaded query={dashboard}>
        {(data) => {
          if (quiet && older.loading) return <Skeleton />;
          if (quiet && older.data?.items.length === 0) return <FirstRun />;
          return (
            <div className="grid gap-4 sm:gap-6">
              <Counts data={data} />
              <MyTickets tickets={data.mine} />
              <div className={`grid items-start gap-4 sm:gap-6 ${org.features.includes("sla") ? "lg:grid-cols-[1.6fr_1fr]" : ""}`}>
                <Section title="Tickets per day" description="New tickets in the last 14 days">
                  <DayCharts label="New tickets per day" dates={data.perDay.map((d) => d.date)} series={[{ name: "Tickets", values: data.perDay.map((d) => d.count) }]} />
                </Section>
                {org.features.includes("sla") && (
                  <Section title="Deadlines" description="Tickets that are not resolved yet">
                    <PartsBar
                      parts={[
                        { name: "On track", value: data.sla.onTrack, className: "bg-teal" },
                        { name: "Close to deadline", value: data.sla.atRisk, className: "bg-sun" },
                        { name: "Overdue", value: data.sla.breached, className: "bg-danger" },
                      ]}
                    />
                  </Section>
                )}
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

function Counts({ data }: { data: DashboardData }) {
  const { slug } = useWorkspace();
  const tickets = `/app/${slug}/tickets`;
  const counts = [
    { name: "Overdue", count: data.overdue, text: data.overdue ? "Past their deadline" : "Nothing is past its deadline", href: `${tickets}?overdue=1`, urgent: data.overdue > 0 },
    { name: "Unassigned", count: data.unassigned, text: data.unassigned ? "Nobody is working on these" : "Every ticket has an owner", href: `${tickets}?assignee=none` },
    { name: "Open", count: data.open, text: "Not resolved yet", href: tickets },
  ];
  return (
    <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      {counts.map((c) => (
        <li key={c.name}>
          <Link
            href={c.href}
            className={`flex h-full items-center gap-4 rounded-xl border p-4 transition-colors duration-150 sm:block sm:p-6 ${c.urgent ? "border-danger bg-danger-soft hover:bg-surface" : "border-line bg-surface hover:bg-teal-soft"}`}
          >
            <span className={`block min-w-14 text-4xl font-semibold sm:text-5xl ${c.urgent ? "text-danger" : ""}`}>{c.count}</span>
            <span className="block sm:mt-3">
              <span className="block text-lg font-semibold">{c.name}</span>
              <span className="block text-muted">{c.text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function MyTickets({ tickets }: { tickets: DashboardData["mine"] }) {
  const { slug, org } = useWorkspace();
  const base = `/app/${slug}/tickets`;
  if (tickets.length === 0)
    return (
      <EmptyState
        title="No tickets are assigned to you"
        action={
          <Link href={`${base}?assignee=none`} className="btn btn-quiet">
            See unassigned tickets
          </Link>
        }
      >
        Take one from the unassigned list and it shows up here.
      </EmptyState>
    );
  return (
    <Section
      title="My tickets"
      actions={
        <Link href={`${base}?assignee=me`} className="text-link inline-flex min-h-11 items-center">
          See all my tickets
        </Link>
      }
    >
      <ul className="divide-y divide-line">
        {tickets.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
            <Link href={`${base}/${t.number}`} className="flex min-h-11 min-w-0 basis-full items-center font-medium hover:underline md:flex-1 md:basis-0">
              <span className="min-w-0 break-words">
                <span className="text-muted">#{t.number}</span> {t.subject}
              </span>
            </Link>
            <PriorityLabel priority={t.priority} />
            <StatusBadge status={t.status} />
            {org.features.includes("sla") && (
              <span className="md:w-48">
                <NextDeadline ticket={t} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function FirstRun() {
  const { slug, org } = useWorkspace();
  const admin = isAdmin(org.role);
  // This only renders after data has loaded, so there is always a window.
  const portal = `${window.location.origin}/portal/${slug}`;
  return (
    <Section title={`Get the first ticket into ${org.name}`} description="Nothing has come in yet. Here is how tickets reach you.">
      <ul className="divide-y divide-line">
        <li className="py-4">
          <h3 className="font-semibold">Share your portal</h3>
          <p className="mt-1 text-muted">Customers and employees send tickets and read your articles here.</p>
          <Link href={`/portal/${slug}`} className="text-link inline-flex min-h-11 items-center break-all">
            {portal}
          </Link>
        </li>
        {admin && (
          <>
            <li className="py-4">
              <h3 className="font-semibold">Connect your support email</h3>
              <p className="mt-1 text-muted">Forward your address, and every email becomes a ticket.</p>
              <Link href={`/app/${slug}/settings/email`} className="text-link inline-flex min-h-11 items-center">
                Set up email
              </Link>
            </li>
            <li className="py-4">
              <h3 className="font-semibold">Invite your team</h3>
              <p className="mt-1 text-muted">Agents can answer tickets as soon as they join.</p>
              <Link href={`/app/${slug}/settings/members`} className="text-link inline-flex min-h-11 items-center">
                Invite people
              </Link>
            </li>
          </>
        )}
      </ul>
    </Section>
  );
}
