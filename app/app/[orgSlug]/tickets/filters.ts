import { priorities, statuses } from "../../../../lib/rules.ts";
import type { TicketFilters } from "@/lib/api";

const keys = ["q", "status", "priority", "assignee", "teamId", "categoryId", "tag", "requesterId", "overdue"] as const;

/** Without a status in the address the list shows unresolved tickets; "all" asks for every status. */
export function parseFilters(params: Pick<URLSearchParams, "get">): TicketFilters {
  const text = (key: string) => params.get(key)?.trim() || undefined;
  const status = params.get("status");
  return {
    q: text("q"),
    status: status === "all" ? undefined : (statuses.find((s) => s.id === status)?.id ?? "unresolved"),
    priority: priorities.find((p) => p.id === params.get("priority"))?.id,
    assignee: text("assignee"),
    teamId: text("teamId"),
    categoryId: text("categoryId"),
    tag: text("tag"),
    requesterId: text("requesterId"),
    overdue: params.get("overdue") === "1" ? "1" : undefined,
  };
}

/** Always in the same order, so equal filters give equal text. */
export function toQuery(filters: TicketFilters) {
  const params = new URLSearchParams();
  for (const key of keys) {
    const value = key === "status" ? (filters.status ?? "all") : filters[key];
    if (value && !(key === "status" && value === "unresolved")) params.set(key, value);
  }
  return params.toString();
}

/** "1002" or "#1002" as typed by a person; null when it is not a ticket number. */
export function parseTicketNumber(text: string) {
  const digits = /^#?([1-9]\d{0,9})$/.exec(text.trim());
  return digits ? Number(digits[1]) : null;
}
