"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmptyState, Loaded, PageHeader, SubmitButton } from "@/components/ui";
import { api, type Ticket, type TicketFilters } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { usePortal } from "@/lib/workspace";
import { ownOnly, TicketRows } from "./shared";

const filters: { id: string; label: string; status?: TicketFilters["status"] }[] = [
  { id: "", label: "All" },
  { id: "open", label: "Open", status: "unresolved" },
  { id: "solved", label: "Solved", status: "resolved" },
  { id: "closed", label: "Closed", status: "closed" },
];

export function TicketList() {
  const { slug } = usePortal();
  const base = `/portal/${slug}/tickets`;
  const chosen = useSearchParams().get("show") ?? "";
  const filter = filters.find((f) => f.id === chosen) ?? filters[0];

  return (
    <div className="mx-auto max-w-3xl text-lg">
      <PageHeader
        title="My tickets"
        actions={
          <Link href={`${base}/new`} className="btn btn-primary">
            Submit a request
          </Link>
        }
      />
      <nav aria-label="Show tickets" className="mb-5 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.id}
            href={f.id ? `${base}?show=${f.id}` : base}
            aria-current={f === filter ? "true" : undefined}
            className={`inline-flex min-h-11 items-center rounded-lg px-4 font-medium ${f === filter ? "bg-teal text-white" : "bg-teal-soft text-teal-deep hover:bg-line"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      <Results key={filter.id} filter={filter} />
    </div>
  );
}

function Results({ filter }: { filter: (typeof filters)[number] }) {
  const { slug, me, role } = usePortal();
  const [pages, setPages] = useState(1);
  const tickets = useQuery(`portal-tickets:${slug}:${filter.id}:${pages}`, async () => {
    const items: Ticket[] = [];
    let cursor: string | null = null;
    // Every page again, so a refresh also updates the ones already on screen.
    for (let i = 0; i < pages; i++) {
      const page = await api.tickets.list(slug, { ...ownOnly(role!, me!), status: filter.status, cursor: cursor ?? undefined });
      items.push(...page.items);
      cursor = page.nextCursor;
      if (!cursor) break;
    }
    return { items, hasMore: cursor !== null };
  });

  return (
    <Loaded query={{ ...tickets, data: tickets.data ?? tickets.previous }}>
      {({ items, hasMore }) =>
        items.length ? (
          <>
            <TicketRows slug={slug} tickets={items} />
            {hasMore && (
              <div className="mt-5 flex justify-center">
                <SubmitButton type="button" className="btn btn-quiet" pending={tickets.loading} onClick={() => !tickets.loading && setPages(pages + 1)}>
                  Load more
                </SubmitButton>
              </div>
            )}
          </>
        ) : filter.status ? (
          <EmptyState title={`No ${filter.label.toLowerCase()} tickets`}>Choose All to see every ticket you sent.</EmptyState>
        ) : (
          <EmptyState
            title="You have not sent any tickets yet"
            action={
              <Link href={`/portal/${slug}/tickets/new`} className="btn btn-primary">
                Submit a request
              </Link>
            }
          >
            Send us a question or a problem, and follow the replies here.
          </EmptyState>
        )
      }
    </Loaded>
  );
}
