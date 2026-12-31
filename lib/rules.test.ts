import assert from "node:assert/strict";
import { test } from "node:test";
import { canMoveTo, isOverdue, safeNext, slugify, textOn, timerState } from "./rules.ts";

test("safeNext keeps people on this site", () => {
  assert.equal(safeNext("/invite/abc?x=1#top", "/home"), "/invite/abc?x=1#top");
  for (const bad of [null, "", "evil.com", "https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "/..//evil.com", "//", "javascript:alert(1)"])
    assert.equal(safeNext(bad, "/home"), "/home", String(bad));
});

test("status moves follow the documentation", () => {
  assert.ok(canMoveTo("new", "open"));
  assert.ok(canMoveTo("resolved", "open"));
  assert.ok(!canMoveTo("new", "resolved"));
  assert.ok(!canMoveTo("closed", "open"));
});

test("SLA timers", () => {
  const timer = { startedAt: 0, dueAt: 100, doneAt: null, status: "open" as const };
  assert.equal(timerState(timer, 74), "on_track");
  assert.equal(timerState(timer, 75), "at_risk");
  assert.equal(timerState(timer, 100), "breached");
  assert.equal(timerState({ ...timer, status: "pending" }, 500), "paused");
  assert.equal(timerState({ ...timer, doneAt: 100 }, 500), "met");
  assert.equal(timerState({ ...timer, doneAt: 101 }, 500), "breached");
  assert.equal(timerState({ ...timer, dueAt: null }, 500), null);
});

test("a late first reply does not keep a ticket overdue", () => {
  const ticket = { status: "open" as const, createdAt: 0, firstResponseDueAt: 10, resolutionDueAt: 100, firstRespondedAt: 20, resolvedAt: null };
  assert.ok(!isOverdue(ticket, 50));
  assert.ok(isOverdue({ ...ticket, firstRespondedAt: null }, 50));
  assert.ok(isOverdue(ticket, 100));
  assert.ok(!isOverdue({ ...ticket, status: "resolved", resolvedAt: 90 }, 200));
});

test("slugify and textOn", () => {
  assert.equal(slugify("  Niño & Sons, Inc. "), "nino-sons-inc");
  assert.equal(textOn("#ffffff"), "#000000");
  assert.equal(textOn("#0f3d3e"), "#ffffff");
});
