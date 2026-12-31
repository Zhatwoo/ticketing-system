"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { api, type Feature, type Organization } from "@/lib/api";
import { useNow, useQuery, useRealtime } from "@/lib/hooks";
import { homeFor, isAdmin, isStaff, planLabel, roleLabel } from "@/lib/rules";
import { useWorkspace, WorkspaceContext } from "@/lib/workspace";
import { AppFrame, ToLogin, type NavItem } from "./app-frame";
import { PageHelp } from "./page-help";
import { EmptyState, ErrorState, Skeleton } from "./ui";

function SubscriptionBanner({ org }: { org: Organization }) {
  const now = useNow();
  const { status, endsAt } = org.subscription;
  // `now` can be up to a minute behind, which would show a new 14-day trial as 15 days.
  const days = endsAt ? Math.max(0, Math.ceil((endsAt - now - 60) / 86_400)) : 0;
  const left = `${days} ${days === 1 ? "day" : "days"}`;
  const text = {
    active: null,
    trialing: `Your trial ends in ${left}.`,
    past_due: `The last payment did not go through. Pay within ${left} to keep full access.`,
    suspended: "This company is suspended. You can read everything, and new tickets still arrive, but nothing can be changed.",
    cancelled: `The subscription is cancelled. The data is deleted in ${left}.`,
  }[status];
  if (!text) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-4 px-4 py-1.5 sm:px-6 lg:px-8 ${status === "trialing" ? "bg-teal-soft text-teal-deep" : "bg-danger-soft text-danger"}`}>
      <p className="py-1.5 font-medium">{text}</p>
      {org.role === "owner" ? (
        <Link href={`/app/${org.slug}/settings/billing`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-3">
          {status === "trialing" ? "Choose a plan" : "Open billing"}
        </Link>
      ) : (
        status !== "trialing" && <p>Ask the owner to open the Billing page.</p>
      )}
    </div>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { orgSlug: slug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const me = useQuery("me", api.me.get);
  const org = useQuery(`org:${slug}`, () => api.organizations.get(slug));
  const staff = org.data ? isStaff(org.data.role) : false;
  const notifications = useQuery(staff ? `notifications:${slug}` : null, () => api.notifications.list(slug));
  useRealtime(slug);

  const requesterHome = org.data && !staff ? homeFor(slug, org.data.role) : null;
  useEffect(() => {
    if (requesterHome) router.replace(requesterHome);
  }, [router, requesterHome]);

  const failed = me.error ?? org.error;
  if (failed?.statusCode === 401) return <ToLogin />;
  if (failed && !(me.data && org.data))
    return (
      <main className="mx-auto w-full max-w-xl p-4 py-16">
        <ErrorState error={failed} />
        <p className="mt-4 text-center">
          <Link href="/select-organization" className="text-link">
            Choose another company
          </Link>
        </p>
      </main>
    );
  if (!me.data || !org.data || !staff)
    return (
      <main className="mx-auto w-full max-w-5xl p-4 py-16">
        <Skeleton />
      </main>
    );

  const base = `/app/${slug}`;
  const items: NavItem[] = [
    { href: `${base}/dashboard`, label: "Dashboard", icon: "dashboard" },
    { href: `${base}/tickets`, label: "Tickets", icon: "ticket" },
    { href: `${base}/customers`, label: "Customers", icon: "people" },
    { href: `${base}/knowledge-base`, label: "Knowledge base", icon: "book" },
    { href: `${base}/reports`, label: "Reports", icon: "chart" },
  ];
  if (isAdmin(org.data.role)) items.push({ href: `${base}/settings`, label: "Settings", icon: "settings" });

  return (
    <WorkspaceContext value={{ slug, org: org.data, me: me.data }}>
      <AppFrame
        title={org.data.name}
        titleHref={`${base}/dashboard`}
        subtitle={`${me.data.name}, ${roleLabel[org.data.role]}`}
        items={items}
        lowerItems={[
          { href: `${base}/notifications`, label: "Notifications", icon: "bell", count: notifications.data?.unread },
          { href: `${base}/account`, label: "My account", icon: "user" },
          { href: "/select-organization", label: "Switch company", icon: "company" },
        ]}
        banner={
          <>
            <SubscriptionBanner org={org.data} />
            <PageHelp />
          </>
        }
      >
        {children}
      </AppFrame>
    </WorkspaceContext>
  );
}

/** Shows `children` only when the company's plan includes the feature. */
export function PlanGate({ feature, name, children }: { feature: Feature; name: string; children: ReactNode }) {
  const { org, slug } = useWorkspace();
  if (org.features.includes(feature)) return children;
  const plan = feature === "api" || feature === "webhooks" || feature === "custom_domain" || feature === "audit_log" ? "Business" : "Pro";
  return (
    <EmptyState
      title={`${name} is part of the ${plan} plan`}
      action={
        org.role === "owner" && (
          <Link href={`/app/${slug}/settings/billing`} className="btn btn-primary">
            See plans
          </Link>
        )
      }
    >
      {org.name} is on {planLabel[org.subscription.plan]}. {org.role !== "owner" && "Only the owner can change the plan."}
    </EmptyState>
  );
}
