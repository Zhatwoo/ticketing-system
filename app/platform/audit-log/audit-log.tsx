"use client";

import { useState } from "react";
import { EmptyState, Loaded, PageHeader, SubmitButton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useQuery } from "@/lib/hooks";

export function PlatformAuditLog() {
  const [pages, setPages] = useState(1);
  const log = useQuery(`platform-audit:${pages}`, async () => {
    let page = await api.platform.auditLogs();
    const items = [...page.items];
    for (let i = 1; i < pages && page.nextCursor; i++) {
      page = await api.platform.auditLogs(page.nextCursor);
      items.push(...page.items);
    }
    return { items, more: page.nextCursor !== null };
  });
  return (
    <>
      <PageHeader title="Audit log" description="Everything SISTEAM staff changed on the platform, newest first." />
      <Loaded query={{ ...log, data: log.data ?? log.previous }}>
        {({ items, more }) =>
          items.length === 0 ? (
            <EmptyState title="Nothing has been logged yet">Changes to plans and companies show up here.</EmptyState>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Person</th>
                      <th scope="col">Action</th>
                      <th scope="col">Changed</th>
                      <th scope="col">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((entry) => (
                      <tr key={entry.id}>
                        <td className="min-w-32 font-medium break-words">{entry.actor}</td>
                        <td className="min-w-40">{entry.action}</td>
                        <td className="min-w-32 max-w-sm break-words">{entry.target}</td>
                        <td className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {more && (
                <div className="mt-4 flex justify-center">
                  <SubmitButton type="button" pending={log.loading} className="btn btn-quiet" onClick={() => !log.loading && setPages(pages + 1)}>
                    Load more
                  </SubmitButton>
                </div>
              )}
            </>
          )
        }
      </Loaded>
    </>
  );
}
