import Link from "next/link";
import { Badge, Time } from "@/components/ui";
import type { LinkedTicket, Me, Role, TicketStatus } from "@/lib/api";
import { isStaff } from "@/lib/rules";

/** The six statuses in words for someone who does not work in support. */
export const statusText: Record<TicketStatus, { label: string; hint: string; color?: string }> = {
  new: { label: "Received", hint: "We have your request and will reply here." },
  open: { label: "Being worked on", hint: "Support is working on this and will reply here." },
  pending: { label: "Waiting for your reply", hint: "Support needs an answer from you to continue.", color: "bg-sun text-night" },
  on_hold: { label: "On hold", hint: "Support is waiting for something from someone else. You do not need to do anything now." },
  resolved: { label: "Solved", hint: "Support marked this as solved. It closes by itself after a few days. If you still have the problem, reopen it.", color: "bg-night text-white" },
  closed: { label: "Closed", hint: "This ticket is finished and no longer takes replies. If you still need help, send a follow-up ticket.", color: "bg-line text-ink" },
};

/** The API gives staff every ticket of the company; in the portal they see only the ones they sent. */
export const ownOnly = (role: Role, me: Me) => (isStaff(role) ? { requesterId: me.id } : {});

export function TicketRows({ slug, tickets }: { slug: string; tickets: (LinkedTicket & { updatedAt?: number })[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {tickets.map((t) => (
        <li key={t.number}>
          <Link href={`/portal/${slug}/tickets/${t.number}`} className="flex flex-col gap-2 px-4 py-4 -outline-offset-2 hover:bg-mist sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5">
            <span className="min-w-0">
              <span className="block font-semibold break-words">{t.subject}</span>
              <span className="block text-base text-muted">
                Ticket #{t.number}
                {t.updatedAt !== undefined && (
                  <>
                    , updated <Time at={t.updatedAt} />
                  </>
                )}
              </span>
            </span>
            <span className="shrink-0">
              <Badge className={statusText[t.status].color}>{statusText[t.status].label}</Badge>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
