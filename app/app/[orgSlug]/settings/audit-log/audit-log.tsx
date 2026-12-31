"use client";

import { useState } from "react";
import { EmptyState, Loaded, PageHeader, SubmitButton } from "@/components/ui";
import { PlanGate } from "@/components/workspace-shell";
import { api, type AuditLog } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";

export function AuditLogPage() {
  return (
    <>
      <PageHeader title="Audit log" description="Who changed what in this company, newest first." />
      <PlanGate feature="audit_log" name="The audit log">
        <Entries />
      </PlanGate>
    </>
  );
}

function Entries() {
  const { slug } = useWorkspace();
  const [pages, setPages] = useState(1);
  // shortcut: every "Load more" reads the earlier pages again so nothing is missed or doubled, add filters or numbered pages when logs get long
  const log = useQuery(`audit-log:${slug}:${pages}`, async () => {
    const items: AuditLog[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < pages; i++) {
      const page = await api.auditLogs(slug, cursor);
      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
      if (!cursor) break;
    }
    return { items, hasMore: cursor !== undefined };
  });

  return (
    <Loaded query={{ ...log, data: log.data ?? log.previous }}>
      {({ items, hasMore }) =>
        items.length === 0 ? (
          <EmptyState title="Nothing recorded yet">Changes to members, settings and billing appear here.</EmptyState>
        ) : (
          <div className="grid gap-4">
            <div className="overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Who</th>
                    <th scope="col">What</th>
                    <th scope="col">Target</th>
                    <th scope="col">When</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((entry) => (
                    <tr key={entry.id}>
                      <td className="min-w-36 font-medium [overflow-wrap:anywhere]">{entry.actor}</td>
                      <td className="min-w-48">{entry.action}</td>
                      <td className="min-w-40 [overflow-wrap:anywhere]">{entry.target}</td>
                      <td className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasMore && (
              <SubmitButton type="button" pending={log.loading} className="btn btn-quiet justify-self-center" onClick={() => !log.loading && setPages(pages + 1)}>
                Load more
              </SubmitButton>
            )}
          </div>
        )
      }
    </Loaded>
  );
}
