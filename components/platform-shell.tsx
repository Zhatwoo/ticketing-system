"use client";

import type { ReactNode } from "react";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { AppFrame, ToLogin } from "./app-frame";
import { PageHelp } from "./page-help";
import { EmptyState, ErrorState, Skeleton } from "./ui";

export function PlatformShell({ children }: { children: ReactNode }) {
  const me = useQuery("me", api.me.get);
  if (me.error?.statusCode === 401) return <ToLogin />;
  if (!me.data || !me.data.isPlatformAdmin)
    return (
      <main className="mx-auto w-full max-w-xl p-4 py-16">
        {me.data ? (
          <EmptyState title="This area is for SISTEAM staff" />
        ) : me.error ? (
          <ErrorState error={me.error} />
        ) : (
          <Skeleton />
        )}
      </main>
    );
  return (
    <AppFrame
      title="SISTEAM platform"
      titleHref="/platform"
      subtitle={me.data.name}
      items={[
        { href: "/platform", label: "Overview", icon: "dashboard" },
        { href: "/platform/organizations", label: "Companies", icon: "company" },
        { href: "/platform/plans", label: "Plans", icon: "card" },
        { href: "/platform/invoices", label: "Invoices", icon: "log" },
        { href: "/platform/audit-log", label: "Audit log", icon: "book" },
      ]}
      lowerItems={[]}
      banner={<PageHelp />}
    >
      {children}
    </AppFrame>
  );
}
