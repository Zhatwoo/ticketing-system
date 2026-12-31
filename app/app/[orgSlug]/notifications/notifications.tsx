"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/toast";
import { Badge, EmptyState, FormError, Loaded, PageHeader, SubmitButton, Time } from "@/components/ui";
import { api, type Notification } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";

export function Notifications() {
  const { slug } = useWorkspace();
  const [pages, setPages] = useState(1);
  // Reads every page again, so what is on screen stays right after something is marked as read.
  const list = useQuery(`notification-list:${slug}:${pages}`, async () => {
    let page = await api.notifications.list(slug);
    const items = [...page.items];
    for (let i = 1; i < pages && page.nextCursor; i++) {
      page = await api.notifications.list(slug, page.nextCursor);
      items.push(...page.items);
    }
    return { items, unread: page.unread, more: page.nextCursor !== null };
  });
  const markRead = useAction((ids?: string[]) => api.notifications.markRead(slug, ids));
  const shown = list.data ?? list.previous;
  const preferences = `/app/${slug}/account`;

  return (
    <>
      <PageHeader
        title="Notifications"
        description={shown && (shown.unread > 0 ? `${shown.unread} unread` : "You have read everything.")}
        actions={
          <>
            <Link href={preferences} className="btn btn-quiet">
              Notification preferences
            </Link>
            {!!shown?.unread && (
              <SubmitButton
                type="button"
                pending={markRead.pending}
                onClick={async () => {
                  if (await markRead.run()) toast("Marked all as read");
                }}
              >
                Mark all as read
              </SubmitButton>
            )}
          </>
        }
      />
      <div className="mb-4 empty:hidden">
        <FormError error={markRead.error} />
      </div>
      <Loaded query={{ ...list, data: shown }}>
        {({ items, more }) =>
          items.length === 0 ? (
            <EmptyState title="No notifications yet">
              You get one when a ticket comes in, is assigned to you, gets a reply or is close to its deadline. Choose which ones you want in your preferences.
            </EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {items.map((n) => (
                  <li key={n.id} className={n.isRead ? "" : "bg-teal-soft"}>
                    {n.ticketNumber !== null ? (
                      <Link
                        href={`/app/${slug}/tickets/${n.ticketNumber}`}
                        onClick={() => {
                          if (!n.isRead) markRead.run([n.id]);
                        }}
                        className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 -outline-offset-2 hover:underline sm:flex-nowrap"
                      >
                        <Content notification={n} />
                      </Link>
                    ) : (
                      <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:flex-nowrap">
                        <Content notification={n} />
                        {!n.isRead && (
                          <button type="button" onClick={() => markRead.run([n.id])} className="text-link min-h-11 whitespace-nowrap">
                            Mark as read
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {more && (
                <div className="mt-4 flex justify-center">
                  <SubmitButton type="button" pending={list.loading} className="btn btn-quiet" onClick={() => !list.loading && setPages(pages + 1)}>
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

function Content({ notification: n }: { notification: Notification }) {
  return (
    <>
      <span className={`min-w-0 basis-full break-words sm:flex-1 sm:basis-0 ${n.isRead ? "" : "font-semibold"}`}>{n.text}</span>
      {!n.isRead && <Badge className="bg-teal text-white">Unread</Badge>}
      <span className="text-sm text-muted">
        <Time at={n.createdAt} />
      </span>
    </>
  );
}
