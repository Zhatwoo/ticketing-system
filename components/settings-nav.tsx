"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { isAdmin } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { EmptyState } from "./ui";

const pages = [
  ["general", "General"],
  ["members", "Members"],
  ["teams", "Teams"],
  ["ticketing", "Ticketing"],
  ["sla", "Deadlines (SLA)"],
  ["automations", "Automations"],
  ["email", "Email"],
  ["integrations", "Integrations"],
  ["billing", "Billing"],
  ["audit-log", "Audit log"],
] as const;

export function SettingsFrame({ children }: { children: ReactNode }) {
  const { slug, org } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  if (!isAdmin(org.role)) return <EmptyState title="Settings are for owners and admins">Ask one of them if something here needs to change.</EmptyState>;

  const links = pages
    .filter(([id]) => id !== "billing" || org.role === "owner")
    .map(([id, label]) => ({ href: `/app/${slug}/settings/${id}`, label }));
  return (
    <div className="grid gap-6 xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-10">
      <nav aria-label="Settings">
        <label className="grid gap-1.5 font-medium xl:hidden">
          Settings page
          <select className="input" value={pathname} onChange={(e) => router.push(e.target.value)}>
            {links.map((l) => (
              <option key={l.href} value={l.href}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <ul className="sticky top-8 hidden gap-0.5 xl:grid">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={pathname === l.href ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-lg px-3 font-medium ${pathname === l.href ? "bg-teal-soft text-teal-deep" : "text-muted hover:bg-teal-soft hover:text-ink"}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
