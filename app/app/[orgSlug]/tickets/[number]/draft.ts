import { canMoveTo, statuses } from "../../../../../lib/rules.ts";
import type { TicketStatus } from "@/lib/api";

export type Mode = "reply" | "note";
/** Two texts, so a note never turns into a public reply by switching. */
export type Draft = { mode: Mode; reply: string; note: string };

export function parseDraft(saved: string | null): Draft {
  let value: Partial<Record<keyof Draft, unknown>> | null = null;
  try {
    value = JSON.parse(saved ?? "null");
  } catch {
    // A damaged draft counts as none.
  }
  const text = (part: unknown) => (typeof part === "string" ? part : "");
  return { mode: value?.mode === "note" ? "note" : "reply", reply: text(value?.reply), note: text(value?.note) };
}

/** A canned reply goes below what is already written. */
export const addText = (current: string, body: string) => (current.trim() ? `${current.trimEnd()}\n\n${body}` : body);

/** Where the ticket stands once a public reply is sent: the first reply opens a new ticket. */
export const statusAfterReply = (status: TicketStatus): TicketStatus => (status === "new" ? "open" : status);

/** Statuses a reply can move the ticket to. Closing is final, so it is never part of sending. */
export function movesAfterReply(status: TicketStatus) {
  const from = statusAfterReply(status);
  return statuses.filter((s) => s.id !== from && s.id !== "closed" && canMoveTo(from, s.id));
}

/** The "@name" being typed just before the cursor. */
export function mentionAt(text: string, caret: number) {
  const found = /(?:^|[\s(])@([^@\n]{0,40})$/.exec(text.slice(0, caret));
  return found && { start: caret - found[1].length - 1, query: found[1] };
}

/** People whose full name, or any word in it, starts with the query. */
export function matchPeople<P extends { name: string }>(people: P[], query: string) {
  const q = query.toLowerCase();
  return people
    .filter(({ name }) => {
      const full = name.toLowerCase();
      return full !== q && (full.startsWith(q) || full.split(" ").some((word) => word.startsWith(q)));
    })
    .slice(0, 6);
}
