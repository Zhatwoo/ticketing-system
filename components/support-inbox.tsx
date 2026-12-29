"use client";

import { useState } from "react";

const tickets = [
  {
    id: 1045,
    subject: "Can't connect to the VPN from home",
    from: "Paolo Cruz",
    team: "IT Support",
    channel: "Email",
    priority: "Urgent",
    status: "New",
    due: "First reply due in 24 min",
    message:
      "The VPN keeps asking me to sign in again. I have a client call at 10 and need the shared drive.",
    note: "His password expired this morning. Reset it before he retries.",
    reply:
      "Hi Paolo, your password had expired. I've sent a reset link to your phone. Please sign in to the VPN again after you change it.",
  },
  {
    id: 1042,
    subject: "3rd floor printer won't print",
    from: "Ana Reyes",
    team: "IT Support",
    channel: "Portal",
    priority: "High",
    status: "Open",
    due: "First reply due in 2 hr",
    message: "The printer beside the pantry shows a red light and nothing comes out.",
    note: "Out of toner. There's a spare cartridge on the 2nd floor.",
    reply: "Hi Ana, I've replaced the toner. Could you try printing again?",
  },
  {
    id: 1043,
    subject: "Wrong items in my order",
    from: "Liza Tan",
    team: "Customer Support",
    channel: "Email",
    priority: "Normal",
    status: "Open",
    due: "First reply due in 5 hr",
    message: "I ordered two boxes of green tea but received coffee. Can you replace them?",
    note: "The warehouse confirmed a packing mistake. A replacement is approved.",
    reply:
      "Hi Liza, sorry about the mix-up. We're sending the two boxes of green tea, and you can keep the coffee.",
  },
  {
    id: 1044,
    subject: "How many leave days do I have left?",
    from: "Marco Diaz",
    team: "HR",
    channel: "Portal",
    priority: "Low",
    status: "New",
    due: "First reply due tomorrow",
    message: "I'm planning a trip in March and want to check my balance before I file.",
    note: "7 days left, including 2 carried over from last year.",
    reply: "Hi Marco, you have 7 days left. You can file the leave from the HR page.",
  },
];

type Progress = { replied?: boolean; resolved?: boolean };

const statusColor: Record<string, string> = {
  New: "bg-teal-soft text-teal-deep",
  Open: "bg-teal text-white",
  Pending: "bg-sun text-night",
  Resolved: "bg-night text-white",
};

export function SupportInbox() {
  const [selected, setSelected] = useState(tickets[0].id);
  const [progress, setProgress] = useState<Record<number, Progress>>({});

  const statusOf = (t: (typeof tickets)[number]) =>
    progress[t.id]?.resolved ? "Resolved" : progress[t.id]?.replied ? "Pending" : t.status;

  const ticket = tickets.find((t) => t.id === selected)!;
  const { replied, resolved } = progress[ticket.id] ?? {};
  const firstName = ticket.from.split(" ")[0];
  const update = (change: Progress) =>
    setProgress((p) => ({ ...p, [ticket.id]: { ...p[ticket.id], ...change } }));

  const outcome = resolved
    ? `Resolved. ${firstName} has been asked to rate the help.`
    : `Reply sent. The timer is paused until ${firstName} answers.`;

  return (
    <div className="overflow-hidden rounded-xl bg-surface text-ink shadow-[0_24px_60px_-20px_rgb(6_31_33/0.55)] lg:grid lg:grid-cols-[19rem_1fr_14rem]">
      <div className="bg-night-raised text-white">
        <h2 className="flex items-baseline justify-between px-4 pt-4 pb-3 text-base tracking-normal">
          Inbox
          <span className="text-sm font-normal text-fog">
            {tickets.filter((t) => !progress[t.id]?.resolved).length} open
          </span>
        </h2>
        <ul>
          {tickets.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={t.id === selected}
                onClick={() => setSelected(t.id)}
                className={`block w-full border-t border-night-line px-4 py-3 text-left transition-colors duration-150 focus-visible:-outline-offset-2 focus-visible:outline-sun ${
                  t.id === selected ? "bg-teal" : "hover:bg-teal-deep"
                }`}
              >
                <span className="block truncate font-medium">{t.subject}</span>
                <span
                  className={`mt-1 flex items-center justify-between gap-3 text-sm ${
                    t.id === selected ? "text-white" : "text-fog"
                  }`}
                >
                  {t.from}
                  <span>{statusOf(t)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex min-h-[29rem] flex-col p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-xl font-semibold tracking-tight">{ticket.subject}</h3>
          <span
            className={`shrink-0 rounded px-2 py-1 text-sm font-semibold ${statusColor[statusOf(ticket)]}`}
          >
            {statusOf(ticket)}
          </span>
        </div>

        <div className="mt-5 grid gap-4">
          <div>
            <p className="text-sm font-semibold">{ticket.from}</p>
            <p className="mt-0.5 max-w-prose">{ticket.message}</p>
          </div>
          <div className="rounded-lg bg-sun-soft px-4 py-3">
            <p className="text-sm font-semibold">Internal note, hidden from {firstName}</p>
            <p className="mt-0.5">{ticket.note}</p>
          </div>
        </div>

        <div className="mt-auto pt-5">
          <div
            className={`rounded-lg px-4 py-3 transition-colors duration-200 ${
              replied ? "bg-teal-soft" : "border border-line"
            }`}
          >
            <p className="text-sm font-semibold">
              {replied ? `You replied to ${firstName}` : `Draft reply to ${firstName}`}
            </p>
            <p className="mt-0.5">{ticket.reply}</p>
          </div>
          <div className="mt-3 flex min-h-11 flex-wrap items-center gap-3">
            {/* One button for every step, so keyboard focus stays in place. */}
            <button
              type="button"
              className={`btn ${resolved ? "btn-quiet" : "btn-primary"}`}
              onClick={() =>
                update(resolved ? { replied: false, resolved: false } : replied ? { resolved: true } : { replied: true })
              }
            >
              {resolved ? "Start over" : replied ? "Mark as resolved" : "Send reply"}
            </button>
            <p aria-live="polite" className="text-sm text-muted">
              {replied && outcome}
            </p>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 content-start gap-x-4 gap-y-4 border-t border-line bg-mist p-4 sm:grid-cols-3 sm:p-6 lg:grid-cols-1 lg:border-t-0 lg:border-l">
        {[
          ["Ticket", `#${ticket.id}`],
          ["Priority", ticket.priority],
          ["Team", ticket.team],
          ["Came in by", ticket.channel],
          ["SLA", resolved ? "Met" : replied ? "Paused" : ticket.due],
        ].map(([term, value]) => (
          <div key={term}>
            <dt className="text-sm text-muted">{term}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
