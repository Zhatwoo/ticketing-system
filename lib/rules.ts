// Product rules from the documentation. The backend enforces them; the UI uses them to show only what works.
import type { NotificationEvent, NotificationPreferences, PlanId, Priority, Role, TicketStatus } from "./api/types";

export const statuses: { id: TicketStatus; label: string }[] = [
  { id: "new", label: "New" },
  { id: "open", label: "Open" },
  { id: "pending", label: "Pending" },
  { id: "on_hold", label: "On hold" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
];
export const statusLabel = Object.fromEntries(statuses.map((s) => [s.id, s.label])) as Record<TicketStatus, string>;

const nextStatuses: Record<TicketStatus, TicketStatus[]> = {
  new: ["open"],
  open: ["pending", "on_hold", "resolved"],
  pending: ["open"],
  on_hold: ["open", "resolved"],
  resolved: ["open", "closed"],
  closed: [],
};
export const canMoveTo = (from: TicketStatus, to: TicketStatus) => from === to || nextStatuses[from].includes(to);

export const priorities: { id: Priority; label: string }[] = [
  { id: "urgent", label: "Urgent" },
  { id: "high", label: "High" },
  { id: "normal", label: "Normal" },
  { id: "low", label: "Low" },
];
export const priorityLabel = Object.fromEntries(priorities.map((p) => [p.id, p.label])) as Record<Priority, string>;

export const roleLabel: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  agent: "Agent",
  employee: "Employee",
  customer: "Customer",
};
export const isStaff = (role: Role) => role === "owner" || role === "admin" || role === "agent";
export const isAdmin = (role: Role) => role === "owner" || role === "admin";

/** Where someone lands in a company: staff in the workspace, requesters in the portal. */
export const homeFor = (slug: string, role: Role) => (isStaff(role) ? `/app/${slug}/dashboard` : `/portal/${slug}`);

export const planLabel: Record<PlanId, string> = {
  trial: "Trial",
  starter: "Starter",
  pro: "Pro",
  business: "Business",
};

/** Only paths inside this site, so a crafted link cannot send people elsewhere after sign-in. */
export function safeNext(next: string | null, fallback: string) {
  if (!next?.startsWith("/") || !URL.canParse(next, "http://internal")) return fallback;
  const url = new URL(next, "http://internal");
  // "/..//evil.com" is tidied into "//evil.com", which a browser reads as another site.
  if (url.origin !== "http://internal" || url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search + url.hash;
}

export const slugify = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export type TimerState = "paused" | "met" | "breached" | "at_risk" | "on_track";

/** State of one SLA timer. `warnAtPercent` comes from the policy; the documentation's default is 75. */
export function timerState(
  timer: { startedAt: number; dueAt: number | null; doneAt: number | null; status: TicketStatus },
  now: number,
  warnAtPercent = 75,
): TimerState | null {
  if (timer.dueAt === null) return null;
  if (timer.doneAt !== null) return timer.doneAt <= timer.dueAt ? "met" : "breached";
  if (timer.status === "pending") return "paused";
  if (now >= timer.dueAt) return "breached";
  const used = (now - timer.startedAt) / (timer.dueAt - timer.startedAt);
  return used * 100 >= warnAtPercent ? "at_risk" : "on_track";
}

type TimedTicket = {
  status: TicketStatus;
  createdAt: number;
  firstResponseDueAt: number | null;
  resolutionDueAt: number | null;
  firstRespondedAt: number | null;
  resolvedAt: number | null;
};
export const firstResponseTimer = (t: TimedTicket) => ({
  startedAt: t.createdAt,
  dueAt: t.firstResponseDueAt,
  doneAt: t.firstRespondedAt,
  status: t.status,
});
export const resolutionTimer = (t: TimedTicket) => ({
  startedAt: t.createdAt,
  dueAt: t.resolutionDueAt,
  doneAt: t.resolvedAt,
  status: t.status,
});
/** Either timer has run out while the ticket is still being worked on. */
export const isOverdue = (t: TimedTicket, now: number) =>
  t.status !== "resolved" &&
  t.status !== "closed" &&
  [firstResponseTimer(t), resolutionTimer(t)].some(
    (timer) => timer.doneAt === null && timerState(timer, now) === "breached",
  );

/** Black or white text, whichever reads better on a company's own color. */
export function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

export const staffEvents: { id: NotificationEvent; label: string }[] = [
  { id: "new_ticket", label: "A new ticket comes in" },
  { id: "assigned", label: "A ticket is assigned to me" },
  { id: "requester_reply", label: "A requester replies" },
  { id: "mention", label: "Someone mentions me in an internal note" },
  { id: "sla_warning", label: "A ticket is close to or past its deadline" },
];
export const requesterEvents: { id: NotificationEvent; label: string }[] = [
  { id: "agent_reply", label: "Support replies to my ticket" },
  { id: "resolved", label: "My ticket is resolved" },
];

// The documentation asks for a limit without naming one. The backend must enforce the same number.
export const maxFileSize = 10 * 1024 * 1024;
export const acceptedFiles = "image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip";

/** Everything is on until the person turns it off. */
export const defaultNotifications = (): NotificationPreferences => {
  const on = () => ({ inApp: true, email: true });
  return {
    new_ticket: on(),
    assigned: on(),
    requester_reply: on(),
    mention: on(),
    sla_warning: on(),
    agent_reply: on(),
    resolved: on(),
  };
};
